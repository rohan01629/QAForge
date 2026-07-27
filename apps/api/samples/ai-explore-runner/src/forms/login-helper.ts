import type { Locator, Page } from '@playwright/test';
import { isLoginUrl } from '../navigation/state-manager';

/**
 * Reliable login for generic apps + Azure AD B2C (LINQX / b2clogin).
 * Prefer concrete <input> selectors — never getByLabel that can resolve to a <form>.
 */
export class LoginHelper {
  async signIn(page: Page): Promise<{ ok: boolean; detail: string }> {
    const user = process.env.TEST_USERNAME?.trim();
    const pass = process.env.TEST_PASSWORD;
    if (!user || !pass) {
      return { ok: false, detail: 'no_credentials' };
    }

    await page.waitForTimeout(300).catch(() => undefined);

    const email = await this.firstVisible(page, [
      page.locator('#signInName'),
      page.locator('#email'),
      page.locator('input[type="email"]'),
      page.locator('input[name="signInName"]'),
      page.locator('input[name="email"]'),
      page.locator('input[autocomplete="username"]'),
      page.locator('form#localAccountForm input[type="email"]'),
      page.locator('form.localAccount input[type="email"]'),
      page.locator('input[placeholder*="email" i]'),
      page.locator('input[placeholder*="Email" i]'),
    ]);

    const password = await this.firstVisible(page, [
      page.locator('#password'),
      page.locator('input[type="password"]'),
      page.locator('input[name="password"]'),
      page.locator('input[autocomplete="current-password"]'),
      page.locator('form#localAccountForm input[type="password"]'),
      page.locator('form.localAccount input[type="password"]'),
    ]);

    if (!email || !password) {
      return {
        ok: false,
        detail: `fields_missing email=${Boolean(email)} password=${Boolean(password)}`,
      };
    }

    // Ensure we target real inputs
    const emailTag = await email.evaluate((el) => el.tagName.toLowerCase()).catch(() => '');
    const passTag = await password.evaluate((el) => el.tagName.toLowerCase()).catch(() => '');
    if (emailTag !== 'input' || passTag !== 'input') {
      return { ok: false, detail: `bad_targets emailTag=${emailTag} passTag=${passTag}` };
    }

    await email.click({ timeout: 5_000 });
    await email.fill('');
    await email.fill(user);
    await password.click({ timeout: 5_000 });
    await password.fill('');
    await password.fill(pass);
    console.log('[explore] login fields filled with provided credentials');

    const clicked = await this.clickSignIn(page);
    if (!clicked) {
      // Last resort: press Enter in password field
      await password.press('Enter').catch(() => undefined);
      console.log('[explore] Sign in click missed — pressed Enter on password');
    } else {
      console.log('[explore] Sign in clicked');
    }

    await page
      .waitForURL((u) => !isLoginUrl(u.toString()), { timeout: 30_000 })
      .catch(() => undefined);
    await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined);
    await page.waitForTimeout(800).catch(() => undefined);

    const stillLogin = isLoginUrl(page.url());
    return {
      ok: !stillLogin,
      detail: stillLogin
        ? `still_on_login url=${page.url()}`
        : `navigated_to ${page.url()}`,
    };
  }

  /** Public so explore loop can force Sign in after filling password */
  async clickSignIn(page: Page): Promise<boolean> {
    const candidates: Locator[] = [
      page.getByRole('button', { name: /^sign in$/i }),
      page.getByRole('button', { name: /sign in/i }),
      page.getByRole('button', { name: /^log in$/i }),
      page.getByRole('button', { name: /log in|login/i }),
      page.locator('#next'), // Azure B2C primary CTA id
      page.locator('button#next'),
      page.locator('input#next'),
      page.locator('button[type="submit"]'),
      page.locator('input[type="submit"]'),
      page.locator('form#localAccountForm button[type="submit"]'),
      page.locator('form.localAccount button'),
    ];

    for (const loc of candidates) {
      const btn = loc.first();
      const visible = await btn.isVisible({ timeout: 1_200 }).catch(() => false);
      if (!visible) continue;
      try {
        await btn.scrollIntoViewIfNeeded().catch(() => undefined);
        await btn.click({ timeout: 8_000 });
        return true;
      } catch {
        try {
          await btn.click({ timeout: 5_000, force: true });
          return true;
        } catch {
          /* try next */
        }
      }
    }
    return false;
  }

  private async firstVisible(
    page: Page,
    locators: Locator[],
  ): Promise<Locator | null> {
    for (const loc of locators) {
      const el = loc.first();
      if (await el.isVisible({ timeout: 1_500 }).catch(() => false)) {
        return el;
      }
    }
    // Soft wait once for B2C form
    await page.waitForSelector('input[type="password"]', { timeout: 10_000 }).catch(() => undefined);
    for (const loc of locators) {
      const el = loc.first();
      if (await el.isVisible({ timeout: 800 }).catch(() => false)) {
        return el;
      }
    }
    return null;
  }
}
