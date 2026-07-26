import { test, expect, type Page } from '@playwright/test';

const AUTH_URL =
  /b2clogin\.com|login\.microsoftonline\.com|\/oauth2\/|signin|sign-in/i;

const LOGIN_EMAIL =
  'input[type="email"], input[name="loginfmt"], input[name="email"], input[name="signInName"], #signInName, #email';

const LOGIN_PASSWORD =
  'input[type="password"], input[name="passwd"], #password, #Password';

async function waitForLoginSurface(page: Page) {
  // LivePlus may keep the app host briefly, then redirect to B2C — wait for either.
  await Promise.race([
    page.waitForURL((url) => AUTH_URL.test(url.href), { timeout: 45_000 }),
    page.locator(LOGIN_EMAIL).first().waitFor({ state: 'visible', timeout: 45_000 }),
  ]).catch(() => undefined);
}

async function loginWithCredentials(page: Page) {
  const username = process.env.TEST_USERNAME!;
  const password = process.env.TEST_PASSWORD!;

  await waitForLoginSurface(page);

  const email = page.locator(LOGIN_EMAIL).first();
  await expect(
    email,
    'Expected a login email field after opening the app (B2C / SSO)',
  ).toBeVisible({ timeout: 45_000 });
  await email.fill(username);

  const next = page.getByRole('button', { name: /next|continue/i }).or(
    page.locator('#idSIButton9, input[type="submit"]').first(),
  );
  if (await next.first().isVisible().catch(() => false)) {
    await next.first().click();
  }

  const passwordField = page.locator(LOGIN_PASSWORD).first();
  await expect(passwordField).toBeVisible({ timeout: 45_000 });
  await passwordField.fill(password);

  const signIn = page
    .getByRole('button', { name: /sign in|log in|login/i })
    .or(page.locator('#idSIButton9, input[type="submit"], button[type="submit"]'))
    .first();
  await signIn.click();

  // Return to the application under test
  await page.waitForURL((url) => !AUTH_URL.test(url.href), { timeout: 90_000 });
}

/**
 * Without credentials: soft smoke (login wall is OK).
 * With TEST_USERNAME + TEST_PASSWORD: must sign in, then verify post-login app.
 */
test('app under test loads after login when credentials provided', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180_000);

  await page.goto(baseURL || '/', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle(/.+/);

  const hasCreds = Boolean(
    process.env.TEST_USERNAME && process.env.TEST_PASSWORD,
  );

  if (!hasCreds) {
    const url = page.url();
    if (AUTH_URL.test(url)) {
      await expect(page.locator(LOGIN_EMAIL).or(page.locator(LOGIN_PASSWORD)).first()).toBeAttached({
        timeout: 20_000,
      });
    } else {
      await expect(page.locator('html')).toBeAttached();
    }
    return;
  }

  // Credentials were provided — always attempt real login, then assert app after SSO.
  await loginWithCredentials(page);

  await expect(page, 'Should leave the identity provider after login').not.toHaveURL(
    AUTH_URL,
  );

  // Post-login smoke: app shell is usable (not a blank / hidden login page)
  await expect(page.locator('body')).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveTitle(/.+/);

  // Prefer a real app landmark if present; fall back to interactive content
  const appShell = page
    .locator('main, [role="main"], nav, header, #root, #app, [data-testid]')
    .first();
  await expect(
    appShell,
    'Expected post-login app UI (main/nav/root). Adjust selectors for LivePlus if this fails.',
  ).toBeVisible({ timeout: 45_000 });
});
