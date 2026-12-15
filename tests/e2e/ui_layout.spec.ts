import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const VIEWPORTS = [
  { name: 'mobile-portrait', width: 390, height: 844 },
  { name: 'mobile-landscape', width: 844, height: 390 },
  { name: 'desktop-pc', width: 1280, height: 720 },
] as const;

const DEFAULT_PORT = 4179;
let serverProc: ChildProcess | null = null;
let baseUrl = process.env.KOMOREBI_BASE_URL ?? `http://127.0.0.1:${DEFAULT_PORT}`;

async function waitForServer(url: string, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await delay(250);
  }
  throw new Error(`Timed out waiting for Vite server at ${url}`);
}

async function dismissTutorialIfPresent(page: Page): Promise<void> {
  const skipSelectors = [
    '[data-testid="btn-tutorial-skip"]',
    '[data-action="tutorial-skip"]',
    'button:has-text("Skip")',
    'button:has-text("Lewati")',
  ];
  for (const sel of skipSelectors) {
    const btn = page.locator(sel).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(100);
      return;
    }
  }
}

async function closeActiveModal(page: Page): Promise<void> {
  const closeSelectors = [
    '[data-testid="btn-modal-close"]',
    '[data-action="close-modal"]',
    '[aria-label="Close"]',
    '[aria-label="Tutup"]',
    'button:has-text("✕")',
  ];
  for (const sel of closeSelectors) {
    const btn = page.locator(sel).last();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(100);
      return;
    }
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
}

async function assertNoLayoutOverlapsOrOverflow(page: Page): Promise<void> {
  const report = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scrollW = document.documentElement.scrollWidth;

    const hudBar = document.querySelector('[data-testid="hud-bar"]');
    const buildDock = document.querySelector('[data-testid="build-dock"]');

    const overlaps: string[] = [];

    if (hudBar) {
      const buttons = Array.from(
        hudBar.querySelectorAll<HTMLElement>('button, [data-testid="hud-day"], [data-testid="hud-star"], [data-testid="hud-money"]'),
      ).filter((el) => {
        const style = window.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      });

      for (let i = 0; i < buttons.length; i++) {
        const a = buttons[i].getBoundingClientRect();
        if (a.left < -1 || a.right > vw + 1) {
          overlaps.push(`HUD element clipped horizontally: ${buttons[i].dataset.testid || buttons[i].textContent?.trim()}`);
        }
        for (let j = i + 1; j < buttons.length; j++) {
          // Skip parent/child pairs
          if (buttons[i].contains(buttons[j]) || buttons[j].contains(buttons[i])) continue;
          const b = buttons[j].getBoundingClientRect();
          const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
          const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          if (ix > 2 && iy > 2) {
            overlaps.push(
              `HUD overlap (${Math.round(ix)}x${Math.round(iy)}): ${buttons[i].dataset.testid || i} vs ${buttons[j].dataset.testid || j}`,
            );
          }
        }
      }
    }

    if (hudBar && buildDock) {
      const hudRect = hudBar.getBoundingClientRect();
      const dockRect = buildDock.getBoundingClientRect();
      const dockStyle = window.getComputedStyle(buildDock);
      if (dockStyle.display !== 'none' && dockRect.height > 0 && hudRect.height > 0) {
        if (hudRect.bottom > dockRect.top + 2) {
          overlaps.push(`HUD bottom (${Math.round(hudRect.bottom)}) overlaps BuildDock top (${Math.round(dockRect.top)})`);
        }
      }
    }

    return { vw, vh, scrollW, overlaps };
  });

  expect(report.scrollW, `Horizontal scroll overflow (${report.scrollW} > ${report.vw})`).toBeLessThanOrEqual(
    report.vw + 1,
  );
  expect(report.overlaps, `Layout overlaps/clipping: ${report.overlaps.join('; ')}`).toEqual([]);
}

async function assertVisibleModalFitsViewport(page: Page): Promise<void> {
  const modalBox = await page.evaluate(() => {
    const modals = Array.from(
      document.querySelectorAll<HTMLElement>('[role="dialog"], [data-modal="true"], .kt-modal'),
    ).filter((el) => {
      const s = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    });
    if (modals.length === 0) return null;
    const m = modals[modals.length - 1];
    const r = m.getBoundingClientRect();
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  });

  if (modalBox) {
    expect(modalBox.left).toBeGreaterThanOrEqual(-1);
    expect(modalBox.right).toBeLessThanOrEqual(modalBox.vw + 1);
    expect(modalBox.top).toBeGreaterThanOrEqual(-1);
    expect(modalBox.bottom).toBeLessThanOrEqual(modalBox.vh + 1);
  }
}

test.describe('Komorebi Tower Multi-Viewport UI & PixiJS QA (Task 11)', () => {
  test.beforeAll(async () => {
    if (process.env.KOMOREBI_BASE_URL) return;
    const viteBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    serverProc = spawn(viteBin, ['vite', '--port', String(DEFAULT_PORT), '--strictPort', '--host', '127.0.0.1'], {
      cwd: 'D:\\Game\\KomorebiTower',
      stdio: 'ignore',
      shell: process.platform === 'win32',
    });
    await waitForServer(baseUrl);
  });

  test.afterAll(async () => {
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
      serverProc = null;
    }
  });

  for (const vp of VIEWPORTS) {
    test(`renders cleanly and passes core flow on ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });

      // 1. Title Screen
      const newGameBtn = page.getByTestId('btn-new-game');
      await expect(newGameBtn).toBeVisible({ timeout: 10000 });
      const titleBox = await newGameBtn.boundingBox();
      expect(titleBox).not.toBeNull();
      expect(titleBox!.height).toBeGreaterThanOrEqual(44);

      await newGameBtn.click();

      // 2. Gameplay HUD & BuildDock visible
      await expect(page.getByTestId('hud-day')).toBeVisible({ timeout: 10000 });
      await expect(page.getByTestId('hud-money')).toBeVisible();
      await expect(page.getByTestId('hud-star')).toBeVisible();
      await expect(page.getByTestId('build-dock')).toBeVisible();

      await dismissTutorialIfPresent(page);

      // 3. Verify PixiJS v8 renderer & non-zero canvas
      const pixiCheck = await page.evaluate(() => {
        const app = (window as unknown as { __komorebiApp?: { renderer?: { name?: string }; ticker?: { started?: boolean } } }).__komorebiApp;
        const canvas = document.querySelector('canvas');
        const rect = canvas?.getBoundingClientRect();
        return {
          hasApp: Boolean(app),
          hasRenderer: Boolean(app?.renderer),
          canvasWidth: rect?.width ?? 0,
          canvasHeight: rect?.height ?? 0,
        };
      });
      expect(pixiCheck.hasApp).toBe(true);
      expect(pixiCheck.hasRenderer).toBe(true);
      expect(pixiCheck.canvasWidth).toBeGreaterThan(100);
      expect(pixiCheck.canvasHeight).toBeGreaterThan(100);

      // 4. Layout checks during gameplay
      await assertNoLayoutOverlapsOrOverflow(page);

      // 5. Build tools interaction (Lobby/Lift/Cafe/Apartment if present in dock)
      const dock = page.getByTestId('build-dock');
      for (const toolId of ['lobby', 'elevator', 'cafe', 'apartment']) {
        const toolBtn = dock.locator(`[data-room-type="${toolId}"], [data-testid="build-${toolId}"]`).first();
        if (await toolBtn.isVisible().catch(() => false)) {
          await toolBtn.click();
          await page.waitForTimeout(80);
          // Click tower canvas center to attempt placement
          const canvas = page.locator('canvas').first();
          const cBox = await canvas.boundingBox();
          if (cBox) {
            await page.mouse.click(cBox.x + cBox.width * 0.5, cBox.y + cBox.height * 0.65);
            await page.waitForTimeout(80);
          }
        }
      }

      // Close tenant modal if triggered by apartment placement
      await closeActiveModal(page);

      // 6. Open & verify Almanac, Chatter, Settings modals
      await page.getByTestId('btn-open-almanac').click();
      await page.waitForTimeout(120);
      await assertVisibleModalFitsViewport(page);
      await closeActiveModal(page);

      const chatterBtn = page.getByTestId('btn-toggle-chatter');
      if (await chatterBtn.isVisible().catch(() => false)) {
        await chatterBtn.click();
        await page.waitForTimeout(100);
        await assertNoLayoutOverlapsOrOverflow(page);
        await chatterBtn.click();
        await page.waitForTimeout(80);
      }

      await page.getByTestId('btn-open-settings').click();
      await page.waitForTimeout(120);
      await assertVisibleModalFitsViewport(page);
      await closeActiveModal(page);

      // 7. Zero console/page errors
      expect(consoleErrors, `Console errors on ${vp.name}: ${consoleErrors.join(' | ')}`).toEqual([]);
      expect(pageErrors, `Page errors on ${vp.name}: ${pageErrors.join(' | ')}`).toEqual([]);
    });
  }
});
