import { expect, test } from '@playwright/test';

test('Brzezina + Trakt Vertical Slice loads painterly 2.5D props and toggles Fallout [A] attack mode', async ({
  page
}, testInfo) => {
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

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?dev=1');
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  // Give async painterly prop sprites time to finish decoding & Sobel normal baking
  await page.waitForTimeout(1200);
  await page.screenshot({ path: testInfo.outputPath('vertical-slice-brzezina.png') });

  // Teleport to Trakt (which has hostile bandits) and verify [A] attack mode toggle
  await page.locator('[data-action="toggle-dev-selector"]').click();
  await page.locator('[data-action="dev-scene-select"]').selectOption('trakt_zasadzka');
  await page.waitForTimeout(1000);

  const attackFab = page.locator('[data-action="toggle-attack-mode"]');
  await expect(attackFab).toBeVisible();
  await page.keyboard.press('a');
  await expect(attackFab).toHaveClass(/is-active/);
  await page.screenshot({ path: testInfo.outputPath('vertical-slice-trakt.png') });
  await page.keyboard.press('a');
  await expect(attackFab).not.toHaveClass(/is-active/);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('Act I and Act II Drakensang painterly 2.5D vistas render cleanly with zero errors', async ({
  page
}, testInfo) => {
  test.setTimeout(150_000);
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
  await expect(page.locator('#viewport-container canvas')).toBeVisible();

  const scenes = [
    'wilczy_brod',
    'stary_mlyn',
    'gluszec',
    'bagna_szarej_wody',
    'spalona_osada',
    'stara_kopalnia'
  ];

  const selector = page.locator('[data-action="dev-scene-select"]');
  for (const sceneId of scenes) {
    if (!(await selector.isVisible())) {
      await page.locator('[data-action="toggle-dev-selector"]').click();
    }
    await selector.selectOption(sceneId);
    await page.waitForTimeout(1100);
    await page.screenshot({ path: testInfo.outputPath(`drakensang-${sceneId}.png`) });
  }

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('Pause menu 3-channel audio mixer persists to localStorage and Character Sheet renders high-res oil portrait', async ({
  page
}) => {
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
  await page.goto('/?devTeleport=1');
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await page.waitForFunction(() => Boolean((window as any).__ostrzeDev?.switchToDevLocation));
  await page.evaluate(() => {
    (window as any).__ostrzeDev.switchToDevLocation('brzezina_dziedziniec');
  });

  // Open Pause Menu via ESC and verify 3-channel audio mixer sliders
  await page.keyboard.press('Escape');
  const musicSlider = page.locator('input[data-audio-channel="music"]');
  const ambientSlider = page.locator('input[data-audio-channel="ambient"]');
  const sfxSlider = page.locator('input[data-audio-channel="sfx"]');
  await expect(musicSlider).toBeVisible();
  await expect(ambientSlider).toBeVisible();
  await expect(sfxSlider).toBeVisible();

  await musicSlider.fill('60');
  await musicSlider.dispatchEvent('input');
  await expect(page.locator('[data-audio-pct="music"]')).toHaveText('60%');

  const savedVolumes = await page.evaluate(() => localStorage.getItem('ulf_crpg_audio_volumes'));
  expect(savedVolumes).toContain('"music":0.6');

  // Close Pause Menu, open Character Sheet via [K], and verify high-res painterly oil portrait WebP
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await page.keyboard.press('k');
  const portraitImg = page.locator('.ostrze-cs-card img').first();
  await expect(portraitImg).toBeVisible();
  const dims = await portraitImg.evaluate((el) => {
    const img = el as HTMLImageElement;
    return { complete: img.complete, w: img.naturalWidth, h: img.naturalHeight, src: img.src };
  });
  expect(dims.complete).toBe(true);
  expect(dims.w).toBeGreaterThanOrEqual(256);
  expect(dims.h).toBeGreaterThanOrEqual(256);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
