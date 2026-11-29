import { expect, test } from '@playwright/test';

test('server login gate requires "ostrze", hides authors on welcome screen, and shows them in License & Credits', async ({
  page
}, testInfo) => {
  test.setTimeout(90_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?auth=1');

  // 1. Login gate is visible
  await expect(page.locator('[data-auth-gate="true"]')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('server-login-gate.png'), fullPage: true });

  // 2. Wrong password is rejected
  await page.locator('#ostrze-auth-password').fill('zlehaslo');
  await page.locator('#ostrze-auth-submit').click();
  await expect(page.locator('[data-auth-error="true"]')).toBeVisible();

  // 3. Future email account tab renders cleanly
  await page.locator('[data-auth-tab="email_account"]').click();
  await expect(page.locator('[data-auth-email-preview="true"]')).toBeVisible();
  await page.locator('#ostrze-auth-switch-gate').click();

  // 4. Correct password ("ostrze") unlocks the welcome screen
  await page.locator('#ostrze-auth-password').fill('ostrze');
  await page.locator('#ostrze-auth-submit').click();

  await expect(page.locator('#ostrze-welcome-form')).toBeVisible();
  const welcomeText = await page.locator('[data-welcome-modal="true"]').innerText();
  expect(welcomeText).not.toContain('Twiist');
  expect(welcomeText).not.toContain('Ulfgaros');
  await page.screenshot({ path: testInfo.outputPath('welcome-cinematic.png'), fullPage: true });

  // 5. License & Credits modal displays authors and license
  await page.locator('#ostrze-welcome-credits').click();
  await expect(page.locator('[data-credits-modal="true"]')).toBeVisible();
  const creditsText = await page.locator('[data-credits-modal="true"]').innerText();
  expect(creditsText).toContain('Twiist');
  expect(creditsText).toContain('Ulfgaros');
  await page.locator('[data-credits-tab="license"]').click();
  await expect(page.locator('[data-credits-modal="true"]')).toContainText('PixiJS');
  await page.locator('#ostrze-credits-close').click();
  await expect(page.locator('#ostrze-welcome-form')).toBeVisible();

  expect(pageErrors).toEqual([]);
});
