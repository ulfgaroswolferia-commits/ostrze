import { expect, test } from '@playwright/test';

test('loads Act VI Finale (Wir na Łysej Skale), shows Chronicle world map, and runs Epilogue Slideshow', async ({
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
  await page.goto('/?chapter=6');

  const introBtn = page.locator('[data-action="narrative-next"]');
  await expect(introBtn).toBeVisible({ timeout: 15_000 });
  await introBtn.click();

  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await expect(page.locator('.ostrze-hub-bar')).toContainText('Wir na Łysej Skale');

  // Verify World Map opens with Wir region & Jarnowo in Chronicle mode
  await page.keyboard.press('m');
  const mapModal = page.locator('[data-worldmap-modal="true"]');
  await expect(mapModal).toBeVisible();
  await expect(mapModal.locator('[data-map-region="wir"]')).toBeVisible();
  await expect(mapModal.locator('[data-map-region="jarnowo"]')).toHaveAttribute(
    'data-map-region-chronicle',
    'true'
  );
  await page.keyboard.press('m');
  await expect(mapModal).toHaveCount(0);

  // Trigger peaceful ending -> illustrated 5-slide Epilogue Slideshow
  await page.getByRole('button', { name: /Zamknij Wir bez walki/i }).click();
  const epilogueModal = page.locator('[data-epilogue-modal="true"]');
  await expect(epilogueModal).toBeVisible();
  await expect(epilogueModal).toContainText('Epilog I');

  for (let i = 0; i < 4; i++) {
    await epilogueModal.locator('[data-epilogue-next="true"]').click();
  }
  await expect(epilogueModal.locator('[data-epilogue-stats="true"]')).toBeVisible();
  await expect(epilogueModal).toContainText('Cisza po wirze');
  await epilogueModal.locator('[data-epilogue-finish="true"]').click();
  await expect(epilogueModal).toHaveCount(0);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
