import { expect, test } from '@playwright/test';
import { OSTRZE_LOCATIONS } from '../../src/game/rules/travel';

test.describe.configure({ mode: 'parallel' });

const SCREENSHOT_LOCATIONS = new Set([
  'brzezina_dziedziniec',
  'wilczy_brod',
  'gluszec',
  'bor_klusownikow',
  'stary_trakt',
  'bagna_szarej_wody',
  'obserwatorium_wzgorze',
  'oboz_wronia_gora',
  'ulfgrod_rynek',
  'loch_pod_palacem',
  'przystan_jarnowo',
  'wir_lysa_skala'
]);

const CHAPTER_GROUPS: ReadonlyArray<{ label: string; prefixes: readonly string[] }> = [
  { label: 'Prolog', prefixes: ['Prolog —'] },
  { label: 'Akt I', prefixes: ['Akt I —'] },
  { label: 'Akt II', prefixes: ['Akt II —'] },
  { label: 'Akt III', prefixes: ['Akt III —'] },
  { label: 'Akt IVa', prefixes: ['Akt IVa —'] },
  { label: 'Akt IVb–c', prefixes: ['Akt IVb —', 'Akt IVc —'] },
  { label: 'Akt V–VI', prefixes: ['Akt V —', 'Akt VI —'] }
];

for (const group of CHAPTER_GROUPS) {
  test(`DEV selector visits all ${group.label} maps with zero errors and no auto-save`, async ({
    page
  }, testInfo) => {
    test.setTimeout(360_000);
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

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?dev=1');
    const canvas = page.locator('#viewport-container canvas');
    await expect(canvas).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-loading-curtain="visible"]')).toHaveCount(0);

    await page.locator('[data-action="toggle-dev-selector"]').click();
    const selector = page.locator('[data-action="dev-scene-select"]');
    await expect(selector.locator('option')).toHaveCount(OSTRZE_LOCATIONS.length + 1);

    const locations = await selector.locator('option').evaluateAll(
      (options, prefixes) =>
        options
          .filter((option) =>
            prefixes.some((prefix) => (option.textContent ?? '').startsWith(prefix))
          )
          .map((option) => (option as HTMLOptionElement).value),
      group.prefixes
    );
    expect(locations.length).toBeGreaterThan(0);

    let previousLocationId: string | null = null;
    for (const locationId of locations) {
      if (!(await selector.isVisible())) {
        await page.locator('[data-action="toggle-dev-selector"]').click();
      }
      const activeSelector = page.locator('[data-action="dev-scene-select"]');
      if (previousLocationId) await expect(activeSelector).toHaveValue(previousLocationId);
      await activeSelector.selectOption(locationId);
      await expect(page.locator('.ostrze-toast').filter({ hasText: 'DEV: teleport' }).last()).toBeVisible({
        timeout: 15_000
      });
      await expect(canvas).toBeVisible();
      const box = await canvas.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThan(200);
      expect(box?.height ?? 0).toBeGreaterThan(200);
      await expect(page.locator('.ostrze-overlay')).toHaveCount(0);
      await expect(page.locator('[data-loading-curtain="visible"]')).toHaveCount(0);
      await expect.poll(() => page.evaluate(() => localStorage.getItem('ostrze_25d_save_v1'))).toBeNull();

      if (SCREENSHOT_LOCATIONS.has(locationId)) {
        await page.waitForTimeout(250);
        await page.screenshot({
          path: testInfo.outputPath(`${locationId}.png`),
          animations: 'disabled'
        });
      }
      previousLocationId = locationId;
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
}
