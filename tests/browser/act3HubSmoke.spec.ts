import { expect, test } from '@playwright/test';

test('opens the Act III hub (Obserwatorium na Szklanym Wzgórzu) lazily with Gwiazdy map & Chronicle regions', async ({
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
  await page.goto('/?chapter=3');

  // Dismiss Act III intro narrative card
  const introBtn = page.locator('[data-action="narrative-next"]');
  await expect(introBtn).toBeVisible({ timeout: 15_000 });
  await introBtn.click();

  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await expect(page.locator('.ostrze-hub-bar')).toContainText('Obserwatorium');

  // Open World Map with [M], verify Gwiazdy tab + Chronicle badges on Pogórze & Głusz
  await page.keyboard.press('m');
  const modal = page.locator('[data-worldmap-modal="true"]');
  await expect(modal).toBeVisible();
  await expect(modal.locator('[data-map-region="gwiazdy"]')).toBeVisible();
  await expect(modal.locator('[data-map-region="pogorze"]')).toHaveAttribute(
    'data-map-region-chronicle',
    'true'
  );
  await expect(modal.locator('[data-map-region="glusz"]')).toHaveAttribute(
    'data-map-region-chronicle',
    'true'
  );
  await expect(modal.locator('[data-map-node="ruiny_stacji"]')).toBeVisible();
  await expect(modal.locator('[data-map-node="szczelina_odlamkow"]')).toBeVisible();
  await expect(modal.locator('[data-map-node="krypta_astrolabium"]')).toBeVisible();

  await page.keyboard.press('m');
  await expect(modal).toHaveCount(0);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
