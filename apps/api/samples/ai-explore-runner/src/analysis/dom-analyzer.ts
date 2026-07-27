import type { Page } from '@playwright/test';
import { DESTRUCTIVE_PATTERNS, type CandidateAction } from '../types';
import { classifyCtaIntent } from '../planning/cta-intent';

export type DomElementSnapshot = {
  tag: string;
  role: string;
  name: string;
  type: string;
  testId: string;
  href: string;
  placeholder: string;
  visible: boolean;
  /** Nearest card / section text for intent + goal matching */
  context: string;
};

export class DomAnalyzer {
  async collectInteractive(page: Page): Promise<DomElementSnapshot[]> {
    return page.evaluate(() => {
      const nodes = Array.from(
        document.querySelectorAll(
          'a, button, input, select, textarea, [role="button"], [role="link"], [role="tab"], [data-testid]',
        ),
      );

      function nearbyContext(html: HTMLElement): string {
        const card = html.closest(
          'article, [class*="card" i], [class*="Card"], [class*="product" i], [class*="tile" i], section, li, [role="listitem"]',
        ) as HTMLElement | null;
        const root = card || html.parentElement;
        if (!root) return '';
        const text = (root.innerText || '').replace(/\s+/g, ' ').trim();
        return text.slice(0, 220);
      }

      return nodes.slice(0, 160).map((el) => {
        const html = el as HTMLElement;
        const input = el as HTMLInputElement;
        const rect = html.getBoundingClientRect();
        const st = getComputedStyle(html);
        const visible =
          rect.width > 0 &&
          rect.height > 0 &&
          st.visibility !== 'hidden' &&
          st.display !== 'none' &&
          st.opacity !== '0';
        return {
          tag: html.tagName.toLowerCase(),
          role: html.getAttribute('role') || '',
          name:
            html.getAttribute('aria-label') ||
            html.getAttribute('name') ||
            html.getAttribute('id') ||
            html.innerText?.trim().slice(0, 80) ||
            '',
          type: input.type || '',
          testId: html.getAttribute('data-testid') || '',
          href: (html as HTMLAnchorElement).href || '',
          placeholder: input.placeholder || '',
          visible,
          context: nearbyContext(html),
        };
      });
    });
  }

  toCandidates(elements: DomElementSnapshot[]): CandidateAction[] {
    const actions: CandidateAction[] = [];
    let i = 0;
    for (const el of elements) {
      if (!el.visible) continue;
      const label = (
        el.name ||
        el.placeholder ||
        el.testId ||
        el.type ||
        el.tag
      ).trim();
      if (!label) continue;
      if (DESTRUCTIVE_PATTERNS.test(label)) continue;

      if (el.tag === 'input' || el.tag === 'textarea') {
        if (['hidden', 'submit', 'button', 'checkbox', 'radio', 'file'].includes(el.type)) {
          continue;
        }
        actions.push({
          id: `fill-${i++}`,
          kind: 'fill',
          rationale: `Fill field "${label}"`,
          locatorHint: el.testId
            ? { strategy: 'testid', testId: el.testId }
            : el.placeholder
              ? {
                  strategy: 'css',
                  css: `input[placeholder="${cssEscape(el.placeholder)}"], textarea[placeholder="${cssEscape(el.placeholder)}"]`,
                }
              : el.name
                ? { strategy: 'label', name: label }
                : { strategy: 'css', css: `${el.tag}[type="${el.type || 'text'}"]` },
          value: '',
          risk: 'low',
          module: 'forms',
          context: el.context,
        });
        continue;
      }

      if (el.tag === 'select') {
        actions.push({
          id: `select-${i++}`,
          kind: 'select',
          rationale: `Select option in "${label}"`,
          locatorHint: el.testId
            ? { strategy: 'testid', testId: el.testId }
            : { strategy: 'label', name: label },
          risk: 'low',
          module: 'forms',
          context: el.context,
        });
        continue;
      }

      const intent = classifyCtaIntent(`${label} ${el.context}`);
      const isNav =
        intent === 'enter_app' ||
        /hotel|flight|train|bus|cab|shop|cart|login|sign|search|menu|home|course|dashboard|workspace/i.test(
          label,
        );
      actions.push({
        id: `click-${i++}`,
        kind: 'click',
        rationale: `Click "${label}"`,
        locatorHint: el.testId
          ? { strategy: 'testid', testId: el.testId }
          : el.role
            ? { strategy: 'role', role: el.role, name: label }
            : { strategy: 'text', text: label.slice(0, 40) },
        risk: intent === 'marketing_exit' ? 'high' : isNav ? 'low' : 'medium',
        module:
          intent === 'enter_app'
            ? 'enter_app'
            : intent === 'marketing_exit'
              ? 'marketing'
              : isNav
                ? 'navigation'
                : 'actions',
        context: el.context,
      });
    }
    return actions.slice(0, 40);
  }
}

function cssEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}
