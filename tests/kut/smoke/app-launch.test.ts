import { test, expect } from '../../../src/fixtures';

/**
 * Works for any APK, no app-specific locators needed.
 * Run this first to confirm emulator + install + launch are wired up.
 */
test.describe('smoke: app launch', () => {
  test('app is installed and in the foreground', async ({ device, appPackage }) => {
    // getForegroundApp() can throw while the app is still starting, so retry.
    await expect
      .poll(async () => (await device.getForegroundApp().catch(() => undefined))?.bundleId, {
        timeout: 60_000,
        intervals: [2_000],
      })
      .toBe(appPackage);
  });

  test('first screen renders', async ({ screen }) => {
    // Count nodes that show text. A blank splash/loading screen has none.
    type Node = { text?: string; children?: Node[] };
    const countText = (nodes: Node[]): number =>
      nodes.reduce((n, node) => n + (node.text?.trim() ? 1 : 0) + countText(node.children ?? []), 0);

    // The debug build takes ~25s to draw its first frame on the emulator.
    await expect
      .poll(async () => countText((await screen.viewTree()) as Node[]), { timeout: 60_000, intervals: [2_000] })
      .toBeGreaterThan(0);
    await screen.screenshot({ path: 'test-results/screenshots/launch.png' });
  });
});
