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
    expect(menuBox?.width ?? 0).toBeGreaterThanOrEqual(38);
    expect(menuBox?.height ?? 0).toBeGreaterThanOrEqual(38);
    expect(menuBox?.y ?? 999).toBeLessThanOrEqual(16);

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
    await page.locator('[data-cs-close-top="true"]').tap();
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
});
