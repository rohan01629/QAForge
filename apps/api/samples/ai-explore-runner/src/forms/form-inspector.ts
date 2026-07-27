import type { Page } from '@playwright/test';
import type { CandidateAction } from '../types';

export class FormInspector {
  async discoverFillable(page: Page): Promise<CandidateAction[]> {
    const fields = await page.evaluate(() => {
      const els = Array.from(
        document.querySelectorAll(
          'input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio]), textarea',
        ),
      ) as HTMLInputElement[];
      return els.slice(0, 20).map((el, i) => {
        const id = el.id || '';
        const name = el.name || '';
        const type = el.type || 'text';
        const placeholder = el.placeholder || '';
        const label =
          el.getAttribute('aria-label') || placeholder || name || id || `field-${i}`;
        // Prefer CSS that always targets the <input>, never a wrapping form
        let css = '';
        if (id) css = `#${CSS.escape(id)}`;
        else if (name) css = `input[name="${CSS.escape(name)}"], textarea[name="${CSS.escape(name)}"]`;
        else if (type === 'email') css = 'input[type="email"]';
        else if (type === 'password') css = 'input[type="password"]';
        else if (placeholder)
          css = `input[placeholder="${placeholder.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"], textarea[placeholder="${placeholder.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`;
        else css = `input:nth-of-type(${i + 1})`;

        return {
          i,
          label,
          type,
          testId: el.getAttribute('data-testid') || '',
          css,
        };
      });
    });

    return fields.map((f) => ({
      id: `form-fill-${f.i}`,
      kind: 'fill' as const,
      rationale: `Fill form field "${f.label}"`,
      locatorHint: f.testId
        ? { strategy: 'testid' as const, testId: f.testId }
        : { strategy: 'css' as const, css: f.css },
      value: generateFieldValue(f.label, f.type),
      risk: 'low' as const,
      module: 'forms',
    }));
  }
}

export function generateFieldValue(name: string, type: string): string {
  const n = `${name} ${type}`.toLowerCase();
  const envUser = process.env.TEST_USERNAME?.trim();
  const envPass = process.env.TEST_PASSWORD;
  if ((type === 'email' || /email|username|user\b|login|signInName/i.test(n)) && envUser) {
    return envUser;
  }
  if ((type === 'password' || /pass/.test(n)) && envPass) {
    return envPass;
  }
  if (type === 'email' || /email/.test(n)) return 'explorer@qaforge.test';
  if (type === 'password' || /pass/.test(n)) return 'ExplorePass1!';
  if (type === 'tel' || /phone|mobile/.test(n)) return '9876543210';
  if (type === 'number' || /guest|adult|room|qty|quantity/.test(n)) return '2';
  if (type === 'date' || /date|check/.test(n)) return '2026-08-15';
  if (/city|destination|location|from|to|where|search/.test(n)) return 'Agra';
  if (/name|first|guest|traveller/.test(n)) return 'Alex Explorer';
  return 'test-data';
}
