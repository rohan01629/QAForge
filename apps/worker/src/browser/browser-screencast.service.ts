import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import {
  cdpPortForJob,
  executionBrowserRedisChannel,
  type BrowserFrameMessage,
} from '@qaforge/shared';
import IORedis from 'ioredis';
import WebSocket from 'ws';

type CdpTarget = {
  id: string;
  type: string;
  webSocketDebuggerUrl?: string;
  url?: string;
};

/**
 * Connects to Chromium over CDP and publishes JPEG screencast frames to Redis
 * so the web UI can show a live "browser in browser" view.
 */
@Injectable()
export class BrowserScreencastService implements OnModuleDestroy {
  private readonly logger = new Logger(BrowserScreencastService.name);
  private readonly redis: IORedis;
  private sessions = new Map<
    string,
    { stop: () => void; ws?: WebSocket }
  >();

  constructor() {
    const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
    this.redis = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  }

  /**
   * Polls until Chromium CDP is up, then streams frames until stop().
   */
  start(jobId: string, port = cdpPortForJob(jobId)): () => void {
    this.stop(jobId);

    let stopped = false;
    let ws: WebSocket | undefined;
    let msgId = 0;
    let currentPageUrl = 'about:blank';
    const pending = new Map<number, (result: unknown) => void>();

    const publish = (payload: BrowserFrameMessage) => {
      void this.redis.publish(
        executionBrowserRedisChannel(jobId),
        JSON.stringify(payload),
      );
    };

    const send = (method: string, params?: Record<string, unknown>) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return Promise.reject(new Error('CDP socket not open'));
      }
      const id = ++msgId;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise<unknown>((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`CDP timeout: ${method}`));
        }, 10_000);
        pending.set(id, (result) => {
          clearTimeout(timer);
          resolve(result);
        });
      });
    };

    const stop = () => {
      stopped = true;
      try {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              id: ++msgId,
              method: 'Page.stopScreencast',
            }),
          );
        }
      } catch {
        /* ignore */
      }
      ws?.close();
      this.sessions.delete(jobId);
      publish({
        type: 'status',
        message: 'screencast_stopped',
        timestamp: new Date().toISOString(),
      });
    };

    this.sessions.set(jobId, { stop, ws });

    const loop = async () => {
      publish({
        type: 'status',
        message: 'waiting_for_browser',
        timestamp: new Date().toISOString(),
      });

      const deadline = Date.now() + 120_000;
      let pageWsUrl: string | undefined;

      while (!stopped && Date.now() < deadline) {
        try {
          const listRes = await fetch(`http://127.0.0.1:${port}/json/list`, {
            signal: AbortSignal.timeout(2000),
          });
          if (listRes.ok) {
            const targets = (await listRes.json()) as CdpTarget[];
            const page = targets.find(
              (t) =>
                t.type === 'page' &&
                t.webSocketDebuggerUrl &&
                !t.url?.startsWith('devtools://'),
            );
            if (page?.webSocketDebuggerUrl) {
              pageWsUrl = page.webSocketDebuggerUrl;
              break;
            }
          }
        } catch {
          /* browser not up yet */
        }
        await new Promise((r) => setTimeout(r, 750));
      }

      if (stopped) return;
      if (!pageWsUrl) {
        publish({
          type: 'error',
          message: `CDP page not found on port ${port}`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      ws = new WebSocket(pageWsUrl);
      const session = this.sessions.get(jobId);
      if (session) session.ws = ws;

      await new Promise<void>((resolve, reject) => {
        ws!.once('open', () => resolve());
        ws!.once('error', (err) => reject(err));
      });

      if (stopped) {
        ws.close();
        return;
      }

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(String(raw)) as {
            id?: number;
            method?: string;
            params?: {
              data?: string;
              sessionId?: number;
              frame?: { url?: string; parentId?: string };
            };
            result?: unknown;
            error?: { message?: string };
          };

          if (msg.id != null && pending.has(msg.id)) {
            const resolve = pending.get(msg.id)!;
            pending.delete(msg.id);
            resolve(msg.result);
            return;
          }

          if (
            msg.method === 'Page.frameNavigated' &&
            msg.params?.frame?.url &&
            !msg.params.frame.parentId
          ) {
            currentPageUrl = msg.params.frame.url;
            publish({
              type: 'status',
              message: 'navigated',
              pageUrl: currentPageUrl,
              timestamp: new Date().toISOString(),
            });
          }

          if (msg.method === 'Page.screencastFrame' && msg.params?.data) {
            const sessionId = msg.params.sessionId;
            publish({
              type: 'frame',
              mimeType: 'image/jpeg',
              data: msg.params.data,
              sessionId,
              pageUrl: currentPageUrl,
              timestamp: new Date().toISOString(),
            });
            if (sessionId != null && ws?.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  id: ++msgId,
                  method: 'Page.screencastFrameAck',
                  params: { sessionId },
                }),
              );
            }
          }
        } catch {
          /* ignore bad frames */
        }
      });

      await send('Page.enable');
      await send('Runtime.enable').catch(() => undefined);
      await send('Page.startScreencast', {
        format: 'jpeg',
        quality: 55,
        maxWidth: 1280,
        maxHeight: 720,
        everyNthFrame: 1,
      });

      // Seed URL from current document
      try {
        const evalResult = (await send('Runtime.evaluate', {
          expression: 'location.href',
          returnByValue: true,
        })) as { result?: { value?: string } };
        if (evalResult?.result?.value) {
          currentPageUrl = String(evalResult.result.value);
        }
      } catch {
        /* ignore */
      }

      publish({
        type: 'status',
        message: 'screencast_started',
        pageUrl: currentPageUrl,
        timestamp: new Date().toISOString(),
      });
      this.logger.log(`Screencast started for job ${jobId} (CDP ${port})`);

      // Keep alive; refresh URL periodically in case SPA navigations miss events
      while (!stopped && ws.readyState === WebSocket.OPEN) {
        try {
          const evalResult = (await send('Runtime.evaluate', {
            expression: 'location.href',
            returnByValue: true,
          })) as { result?: { value?: string } };
          const href = evalResult?.result?.value;
          if (href && href !== currentPageUrl) {
            currentPageUrl = String(href);
            publish({
              type: 'status',
              message: 'navigated',
              pageUrl: currentPageUrl,
              timestamp: new Date().toISOString(),
            });
          }
        } catch {
          /* ignore */
        }
        await new Promise((r) => setTimeout(r, 1000));
      }
    };

    void loop().catch((err) => {
      this.logger.warn(
        `Screencast ended for ${jobId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      publish({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
        timestamp: new Date().toISOString(),
      });
    });

    return stop;
  }

  stop(jobId: string) {
    this.sessions.get(jobId)?.stop();
  }

  async onModuleDestroy() {
    for (const jobId of [...this.sessions.keys()]) this.stop(jobId);
    await this.redis.quit();
  }
}
