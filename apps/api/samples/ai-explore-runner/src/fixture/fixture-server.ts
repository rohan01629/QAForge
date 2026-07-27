import * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { AddressInfo } from 'node:net';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

/**
 * Serves apps/api/samples/explore-fixture-site (or sibling when packaged).
 * App URL aliases: fixture: | sample:fixture | explore-fixture
 */
export function isFixtureAlias(url: string): boolean {
  const t = url.trim().toLowerCase();
  return (
    t === 'fixture:' ||
    t === 'sample:fixture' ||
    t === 'explore-fixture' ||
    t === 'fixture'
  );
}

export async function startFixtureServer(): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const candidates = [
    path.resolve(process.cwd(), 'explore-fixture-site'),
    path.resolve(__dirname, '../../../explore-fixture-site'),
    path.resolve(process.cwd(), '../explore-fixture-site'),
    path.resolve(process.cwd(), 'samples/explore-fixture-site'),
  ];
  const root = candidates.find((d) => fs.existsSync(path.join(d, 'index.html')));
  if (!root) {
    throw new Error(
      `explore-fixture-site not found. Looked in: ${candidates.join(', ')}`,
    );
  }

  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let filePath = path.join(root, reqPath === '/' ? 'index.html' : reqPath);
    if (!filePath.startsWith(root)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(root, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/`;
  console.log(`[explore] fixture site serving at ${baseUrl} (root=${root})`);

  return {
    baseUrl,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
