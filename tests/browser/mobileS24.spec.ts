import { expect, test } from '@playwright/test';

test.describe('Mobile Samsung Galaxy S24 compatibility (Landscape & Portrait)', () => {
  test('S24 Landscape (844x390, touch): login gate, welcome, creator, playable Brzezina & touch gestures', async ({
    browser
  }, testInfo) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 3
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/?auth=1');

    // 0. PWA manifest & standalone metadata are present
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /manifest\.webmanifest$/);

    // 1. Login gate fits and works on mobile landscape
    await expect(page.locator('[data-auth-gate="true"]')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('s24-landscape-login.png') });
    await page.locator('#ostrze-auth-password').fill('ostrze');
    await page.locator('#ostrze-auth-submit').tap();

    // 2. Welcome screen visible & no authors shown
    await expect(page.locator('#ostrze-welcome-form')).toBeVisible();
    const welcomeText = await page.locator('[data-welcome-modal="true"]').innerText();
    expect(welcomeText).not.toContain('Twiist');
    expect(welcomeText).not.toContain('Ulfgaros');
    await page.screenshot({ path: testInfo.outputPath('s24-landscape-welcome.png') });

    // Start new game
    await page.locator('#ostrze-welcome-name').fill('S24 Adept');
    await page.locator('#ostrze-welcome-form button[type="submit"]').tap();

    // 3. Pass 3 intro cards via tap
    for (let i = 0; i < 3; i += 1) {
      const nextBtn = page.locator('[data-action="narrative-next"]');
      await expect(nextBtn).toBeVisible();
      await nextBtn.scrollIntoViewIfNeeded();
      await nextBtn.tap();
    }

    // 4. Character creator on mobile landscape
    await expect(page.locator('.ostrze-creator-card')).toBeVisible();
    for (let p = 0; p < 5; p += 1) {
      const incBtn = page.locator('[data-attr-inc="sila"]');
      await incBtn.scrollIntoViewIfNeeded();
      await incBtn.tap();
    }
    const submitCreator = page.locator('[data-action="creator-submit"]');
    await submitCreator.scrollIntoViewIfNeeded();
    await submitCreator.tap();

    // 5. Playable Brzezina courtyard
    await expect(page.locator('.ostrze-creator-card')).toHaveCount(0);
    const canvas = page.locator('#viewport-container canvas');
    await expect(canvas).toBeVisible();

    const touchAction = await canvas.evaluate((el) => getComputedStyle(el).touchAction);
    expect(touchAction).toBe('none');

    // 6. Dedicated Mobile Touch Shell: zero desktop exploration clutter, only 2 compact top corners
    await expect(page.locator('#hud-root .top-bar')).toBeHidden();
    await expect(page.locator('#hud-root .bottom-hud .hero-card')).toBeHidden();
    await expect(page.locator('#hud-root .bottom-hud .chronicle-log')).toBeHidden();

    const statusPill = page.locator('.ostrze-mobile-status-pill');
    await expect(statusPill).toBeVisible();
    const statusBox = await statusPill.boundingBox();
    expect(statusBox?.height ?? 999).toBeLessThanOrEqual(40);
    expect(statusBox?.y ?? 999).toBeLessThanOrEqual(16);

    const menuBtn = page.locator('[data-action="toggle-mobile-drawer"]');
    await expect(menuBtn).toBeVisible();
    const menuBox = await menuBtn.boundingBox();
    expect(menuBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(menuBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(menuBox?.y ?? 999).toBeLessThanOrEqual(16);

    // 6a. Bottom-right quick-action thumb cluster (3 buttons >= 44x44px)
    const thumbCluster = page.locator('.ostrze-mobile-thumb-cluster');
    await expect(thumbCluster).toBeVisible();
    for (const action of ['highlight', 'stealth', 'recenter'] as const) {
      const btn = thumbCluster.locator(`[data-mobile-thumb-action="${action}"]`);
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    const thumbStealth = thumbCluster.locator('[data-mobile-thumb-action="stealth"]');
    await expect(thumbStealth).not.toHaveClass(/is-active/);
    await thumbStealth.tap();
    await expect(thumbStealth).toHaveClass(/is-active/);
    await thumbStealth.tap();
    await expect(thumbStealth).not.toHaveClass(/is-active/);

    // 6b. Open ☰ Mobile Slide-Over Drawer: auto-enabled highlight toggles cleanly, recenter & Character Sheet work
    await menuBtn.tap();
    const drawer = page.locator('.ostrze-mobile-drawer');
    await expect(drawer).toBeVisible();
    const highlightBtn = drawer.locator('[data-mobile-drawer-action="highlight"]');
    await expect(highlightBtn).toHaveClass(/is-active/);
    await highlightBtn.tap();
    await expect(highlightBtn).not.toHaveClass(/is-active/);
    await highlightBtn.tap();
    await expect(highlightBtn).toHaveClass(/is-active/);

    await drawer.locator('[data-mobile-drawer-action="char"]').tap();
    const csCard = page.locator('.ostrze-cs-card');
    await expect(csCard).toBeVisible();
    const csBox = await csCard.boundingBox();
    expect(csBox?.height ?? 999).toBeLessThanOrEqual(390);
    const closeTopBtn = page.locator('[data-cs-close-top="true"]');
    const closeTopBox = await closeTopBtn.boundingBox();
    expect(closeTopBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(closeTopBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    await closeTopBtn.tap();
    await expect(csCard).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('s24-landscape-playable.png') });

    // 7. Synthetic 1-finger touch drag & 2-finger pinch-to-zoom on canvas
    const gestureResult = await canvas.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;

      // 1-finger drag
      el.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerId: 1,
          pointerType: 'touch',
          clientX: cx,
          clientY: cy,
          bubbles: true
        })
      );
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          pointerId: 1,
          pointerType: 'touch',
          clientX: cx + 45,
          clientY: cy + 25,
          bubbles: true
        })
      );
      window.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerId: 1,
          pointerType: 'touch',
          clientX: cx + 45,
          clientY: cy + 25,
          bubbles: true
        })
      );

      // 2-finger pinch
      el.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerId: 2,
          pointerType: 'touch',
          clientX: cx - 40,
          clientY: cy,
          bubbles: true
        })
      );
      el.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerId: 3,
          pointerType: 'touch',
          clientX: cx + 40,
          clientY: cy,
          bubbles: true
        })
      );
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          pointerId: 2,
          pointerType: 'touch',
          clientX: cx - 80,
          clientY: cy,
          bubbles: true
        })
      );
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          pointerId: 3,
          pointerType: 'touch',
          clientX: cx + 80,
          clientY: cy,
          bubbles: true
        })
      );
      window.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerId: 2,
          pointerType: 'touch',
          clientX: cx - 80,
          clientY: cy,
          bubbles: true
        })
      );
      window.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerId: 3,
          pointerType: 'touch',
          clientX: cx + 80,
          clientY: cy,
          bubbles: true
        })
      );
      return true;
    });
    expect(gestureResult).toBe(true);

    // Check no horizontal viewport overflow
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflowX).toBeLessThanOrEqual(2);
    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test('S24 Portrait (390x844, touch): login gate, welcome, and License & Credits fit cleanly', async ({
    browser
  }, testInfo) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 3
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/?auth=1');
    await expect(page.locator('[data-auth-gate="true"]')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('s24-portrait-login.png') });

    const loginOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(loginOverflow).toBeLessThanOrEqual(2);

    await page.locator('#ostrze-auth-password').fill('ostrze');
    await page.locator('#ostrze-auth-submit').tap();

    await expect(page.locator('#ostrze-welcome-form')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('s24-portrait-welcome.png') });

    await page.locator('#ostrze-welcome-credits').tap();
    await expect(page.locator('[data-credits-modal="true"]')).toBeVisible();
    await expect(page.locator('[data-credits-modal="true"]')).toContainText('Twiist');
    await expect(page.locator('[data-credits-modal="true"]')).toContainText('Ulfgaros');
    await page.locator('#ostrze-credits-close').tap();
    await expect(page.locator('#ostrze-welcome-form')).toBeVisible();

    const portraitOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(portraitOverflow).toBeLessThanOrEqual(2);
    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test('Tablet Landscape (1024x768, touch): full tablet HUD, collapsed chronicle, 44px FABs & centered modal', async ({
    browser
  }, testInfo) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({
      viewport: { width: 1024, height: 768 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/?auth=1');
    await page.locator('#ostrze-auth-password').fill('ostrze');
    await page.locator('#ostrze-auth-submit').tap();

    await page.locator('#ostrze-welcome-name').fill('Tablet Adept');
    await page.locator('#ostrze-welcome-form button[type="submit"]').tap();

    for (let i = 0; i < 3; i += 1) {
      const nextBtn = page.locator('[data-action="narrative-next"]');
      await expect(nextBtn).toBeVisible();
      await nextBtn.tap();
    }

    await expect(page.locator('.ostrze-creator-card')).toBeVisible();
    const quickStartBtn = page.locator('[data-action="creator-quickstart"]');
    if ((await quickStartBtn.count()) > 0) {
      await quickStartBtn.tap();
    } else {
      for (let p = 0; p < 5; p += 1) {
        await page.locator('[data-attr-inc="sila"]').tap();
      }
      await page.locator('[data-action="creator-submit"]').tap();
    }

    await expect(page.locator('.ostrze-creator-card')).toHaveCount(0);
    await expect(page.locator('#viewport-container canvas')).toBeVisible();

    // Tablet uses full HUD, NOT phone Mobile Shell
    const topBar = page.locator('#hud-root .top-bar');
    await expect(topBar).toBeVisible();
    await expect(page.locator('.ostrze-mobile-shell')).toBeHidden();
    await expect(page.locator('.ostrze-mobile-thumb-cluster')).toBeHidden();

    // Chronicle log list is collapsed by default on tablet touch
    await expect(page.locator('#hud-root .chronicle-log .log-list')).toBeHidden();

    // FAB buttons are >= 44x44px and sit cleanly below top bar without overlapping it
    const topBarBox = await topBar.boundingBox();
    for (const sel of ['.ostrze-help-fab', '.ostrze-highlight-fab', '.ostrze-recenter-fab']) {
      const fab = page.locator(sel);
      await expect(fab).toBeVisible();
      const fabBox = await fab.boundingBox();
      expect(fabBox?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(fabBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      if (topBarBox && fabBox) {
        expect(fabBox.y).toBeGreaterThanOrEqual(topBarBox.y + topBarBox.height - 2);
      }
    }

    // Open Character Sheet and verify centered bounds & 44px close button
    await page.locator('#hud-root .hero-card [data-action="open-char-sheet"]').tap();
    const csCard = page.locator('.ostrze-cs-card');
    await expect(csCard).toBeVisible();
    const csBox = await csCard.boundingBox();
    expect(csBox?.height ?? 9999).toBeLessThanOrEqual(768);
    expect(csBox?.width ?? 9999).toBeLessThanOrEqual(1024);
    const closeBtn = page.locator('[data-cs-close-top="true"]');
    const closeBox = await closeBtn.boundingBox();
    expect(Math.round(closeBox?.width ?? 0)).toBeGreaterThanOrEqual(44);
    expect(Math.round(closeBox?.height ?? 0)).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: testInfo.outputPath('tablet-landscape-charsheet.png') });
    await closeBtn.tap();
    await expect(csCard).toHaveCount(0);

    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(tabletOverflow).toBeLessThanOrEqual(2);
    expect(pageErrors).toEqual([]);
    await context.close();
  });
});
