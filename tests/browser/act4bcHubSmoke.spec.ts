import { expect, test } from '@playwright/test';

test('opens the Act IVb hub (Ulfgród) lazily with Stolica map & Chronicle tabs, and loads Act IVc Loch', async ({
  page
}) => {
  test.setTimeout(60_000);
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (!txt.toLowerCase().includes('audiocontext')) {
        consoleErrors.push(txt);
      }
    }
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?chapter=4b');

  const introBtn = page.locator('[data-action="narrative-next"]');
  await expect(introBtn).toBeVisible({ timeout: 15_000 });
  await introBtn.click();

  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await expect(page.locator('[data-loading-curtain="visible"]')).toHaveCount(0);
  await expect(page.locator('.ostrze-hub-bar')).toContainText('Ulfgród');

  await page.keyboard.press('m');
  const modal = page.locator('[data-worldmap-modal="true"]');
  await expect(modal).toBeVisible({ timeout: 10_000 });
  await expect(modal.locator('[data-map-region="stolica"]')).toBeVisible();
  await expect(modal.locator('[data-map-region="front"]')).toHaveAttribute(
    'data-map-region-chronicle',
    'true'
  );
  await expect(modal.locator('[data-map-node="palac"]')).toBeVisible();
  await expect(modal.locator('[data-map-node="piwnice_szklarzy"]')).toBeVisible();
  await page.keyboard.press('m');
  await expect(modal).toHaveCount(0);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
