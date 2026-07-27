import type { Page } from '@playwright/test';
import type { CandidateAction } from '../types';

/**
 * Detect open dialogs/drawers and surface data-row selection so explore
 * enters the workspace instead of thrashing Close / New / profile menus.
 */
export class ModalHelper {
  async hasOpenModal(page: Page): Promise<boolean> {
    return page
      .evaluate(() => {
        const sels = [
          '[role="dialog"]',
          '[aria-modal="true"]',
          '.modal.show',
          '.ant-modal-wrap',
          '.MuiModal-root',
          '.chakra-modal__content',
          '[class*="Modal"][class*="open" i]',
          '[class*="drawer"][class*="open" i]',
        ];
        for (const s of sels) {
          const el = document.querySelector(s) as HTMLElement | null;
          if (!el) continue;
          const r = el.getBoundingClientRect();
          if (r.width > 80 && r.height > 80) return true;
        }
        // Heuristic: heading + table overlay
        const tables = Array.from(document.querySelectorAll('table, [role="table"]'));
        for (const t of tables) {
          const r = (t as HTMLElement).getBoundingClientRect();
          if (r.width > 200 && r.height > 100) {
            const txt = (t.closest('[class*="modal" i], [role="dialog"], section, div') as HTMLElement)
              ?.innerText?.slice(0, 80)
              ?.toLowerCase();
            if (txt && /well|pad|select|choose|list|search/i.test(txt)) return true;
          }
        }
        return false;
      })
      .catch(() => false);
  }

  /** Prefer selecting an existing list/table row over create/close chrome. */
  async rowCandidates(page: Page): Promise<CandidateAction[]> {
    const rows = await page
      .evaluate(() => {
        const out: Array<{ text: string; index: number }> = [];
        const rowEls = Array.from(
          document.querySelectorAll(
            '[role="dialog"] [role="row"], [aria-modal="true"] [role="row"], [role="dialog"] tbody tr, [aria-modal="true"] tbody tr, table tbody tr',
          ),
        ) as HTMLElement[];
        let i = 0;
        for (const row of rowEls.slice(0, 8)) {
          const r = row.getBoundingClientRect();
          if (r.width < 40 || r.height < 12) continue;
          const text = (row.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 80);
          if (!text || /pad name|well name|latitude|longitude|^#$/i.test(text)) continue; // header
          out.push({ text, index: i++ });
        }
        return out;
      })
      .catch(() => [] as Array<{ text: string; index: number }>);

    return rows.map((row, i) => ({
      id: `modal-row-${i}`,
      kind: 'click' as const,
      rationale: `Select list row "${row.text.slice(0, 40)}"`,
      locatorHint: {
        strategy: 'css' as const,
        // Prefer dialog/table body rows; skip header by nth-child offset
        css: `[role="dialog"] tbody tr:nth-child(${row.index + 1}), [aria-modal="true"] tbody tr:nth-child(${row.index + 1}), table tbody tr:nth-child(${row.index + 1}), [role="dialog"] [role="row"]:nth-child(${row.index + 2})`,
      },
      risk: 'low' as const,
      module: 'select_row',
      context: row.text,
    }));
  }

  async dismiss(page: Page): Promise<boolean> {
    // Escape first — least destructive
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(400).catch(() => undefined);
    if (!(await this.hasOpenModal(page))) return true;

    const closers = [
      page.getByRole('button', { name: /^close$/i }),
      page.getByRole('button', { name: /^cancel$/i }),
      page.locator('[aria-label*="close" i]').first(),
      page.locator('button:has-text("×"), button:has-text("✕")').first(),
    ];
    for (const loc of closers) {
      if (await loc.first().isVisible({ timeout: 600 }).catch(() => false)) {
        await loc.first().click({ timeout: 3_000 }).catch(() => undefined);
        await page.waitForTimeout(300).catch(() => undefined);
        if (!(await this.hasOpenModal(page))) return true;
      }
    }
    return !(await this.hasOpenModal(page));
  }
}

/** Profile / account chrome — explore late, not first. */
export const CHROME_NOISE_RE =
  /user-dropdown|user menu|profile|avatar|account menu|logout|log out|sign out|notifications?|help centre|help center|settings$/i;

/** Create flows during happy-path explore — defer until workspace is entered. */
export const CREATE_FLOW_RE =
  /\b(new pad|new well|create pad|create well|add pad|add well|create new|add new)\b/i;

export function isChromeNoise(text: string): boolean {
  return CHROME_NOISE_RE.test(text);
}

export function isCreateFlow(text: string): boolean {
  return CREATE_FLOW_RE.test(text);
}
