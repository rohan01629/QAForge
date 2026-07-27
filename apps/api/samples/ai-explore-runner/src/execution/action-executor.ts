import type { Page, Locator } from '@playwright/test';
import type { CandidateAction, LocatorHint } from '../types';
import { DESTRUCTIVE_PATTERNS } from '../types';
import { MARKETING_EXIT_CTA_RE } from '../planning/cta-intent';

export class ActionExecutor {
  async execute(page: Page, action: CandidateAction): Promise<{ ok: boolean; error?: string }> {
    if (DESTRUCTIVE_PATTERNS.test(action.rationale) || DESTRUCTIVE_PATTERNS.test(action.value ?? '')) {
      return { ok: false, error: 'blocked_destructive_action' };
    }
    if (
      action.kind === 'click' &&
      MARKETING_EXIT_CTA_RE.test(`${action.rationale} ${action.context ?? ''}`)
    ) {
      return { ok: false, error: 'blocked_marketing_exit' };
    }

    try {
      const locator = this.resolve(page, action.locatorHint);
      switch (action.kind) {
        case 'click':
          await locator.first().click({ timeout: 8_000 });
          break;
        case 'fill': {
          const value = action.value || this.syntheticValue(action);
          const target = await this.resolveFillable(page, locator);
          if (!target) {
            return { ok: false, error: 'fill_target_not_input' };
          }
          await target.click({ timeout: 5_000 }).catch(() => undefined);
          await target.fill(value, { timeout: 8_000 });
          break;
        }
        case 'select':
          await locator.first().selectOption({ index: 1 }).catch(async () => {
            await locator.first().click({ timeout: 5_000 });
          });
          break;
        case 'press':
          await page.keyboard.press(action.value || 'Enter');
          break;
        case 'scroll':
          await page.mouse.wheel(0, 600);
          break;
        case 'wait':
          await page.waitForTimeout(Number(action.value) || 800);
          break;
        default:
          return { ok: false, error: `unsupported_kind_${action.kind}` };
      }
      await page.waitForLoadState('domcontentloaded', { timeout: 10_000 }).catch(() => undefined);
      await page.waitForTimeout(400);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message.slice(0, 300) : String(err),
      };
    }
  }

  resolve(page: Page, hint: LocatorHint): Locator {
    switch (hint.strategy) {
      case 'testid':
        return page.getByTestId(hint.testId || '');
      case 'role':
        return page.getByRole((hint.role || 'button') as Parameters<Page['getByRole']>[0], {
          name: hint.name ? new RegExp(escapeRegex(hint.name.slice(0, 40)), 'i') : undefined,
        });
      case 'label': {
        const name = (hint.name || '').slice(0, 40);
        const re = new RegExp(escapeRegex(name), 'i');
        // Inputs only — bare getByLabel can match Azure B2C <form class="localAccount">
        return page
          .getByRole('textbox', { name: re })
          .or(
            page.locator(
              `input[aria-label*="${cssAttr(name)}" i], input[placeholder*="${cssAttr(name)}" i], input[name*="${cssAttr(name)}" i], input[id*="${cssAttr(name)}" i], textarea[aria-label*="${cssAttr(name)}" i], textarea[placeholder*="${cssAttr(name)}" i]`,
            ),
          )
          .or(page.locator('input[type="password"]'));
      }
      case 'text':
        return page.getByText(hint.text || '', { exact: false });
      case 'css':
      default:
        return page.locator(hint.css || 'body');
    }
  }

  /** Never fill a non-input (e.g. Azure B2C <form id="localAccountForm">). */
  private async resolveFillable(_page: Page, locator: Locator): Promise<Locator | null> {
    const first = locator.first();
    const tag = await first
      .evaluate((el) => el.tagName.toLowerCase())
      .catch(() => '');
    if (tag === 'input' || tag === 'textarea') return first;
    const nested = first
      .locator('input:not([type=hidden]):not([type=submit]):not([type=button]), textarea')
      .first();
    if (await nested.isVisible({ timeout: 1_500 }).catch(() => false)) return nested;
    return null;
  }

  private syntheticValue(action: CandidateAction): string {
    const blob = `${action.rationale} ${action.locatorHint.name ?? ''} ${action.locatorHint.testId ?? ''}`.toLowerCase();
    const envUser = process.env.TEST_USERNAME?.trim();
    const envPass = process.env.TEST_PASSWORD;
    if (/email|e-mail|username|user\b|login/i.test(blob) && envUser) return envUser;
    if (/pass/.test(blob) && envPass) return envPass;
    if (/email|e-mail/.test(blob)) return 'explorer@qaforge.test';
    if (/pass/.test(blob)) return 'ExplorePass1!';
    if (/phone|mobile|tel/.test(blob)) return '9876543210';
    if (/city|destination|location|from|to|where/.test(blob)) return 'Agra';
    if (/name|guest|traveller|first/.test(blob)) return 'Alex Explorer';
    if (/search|query|q\b/.test(blob)) return 'hotel';
    if (/date|check/.test(blob)) return '2026-08-15';
    return 'test';
  }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cssAttr(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}
