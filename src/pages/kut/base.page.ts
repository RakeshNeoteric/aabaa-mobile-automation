import type { Locator, Screen } from 'mobilewright';

/** Shared helpers for every screen of the app. */
export abstract class BasePage {
  constructor(protected readonly screen: Screen) {}

  /** Exact visible text on the screen. */
  text(value: string | RegExp) {
    return typeof value === 'string'
      ? this.screen.getByText(value, { exact: true })
      : this.screen.getByText(value);
  }

  async goBack() {
    await this.screen.goBack();
  }

  async scrollDown() {
    await this.screen.swipe('up');
  }

  /** True if the locator becomes visible within `timeout` ms (for optional popups). */
  async isShown(locator: Locator, timeout = 3_000): Promise<boolean> {
    try {
      await locator.waitFor({ timeout });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Tap a point relative to an element (for controls with no accessibility node, e.g. a
   * custom checkbox next to its label). `dx`/`dy` are multiples of the element's height.
   */
  async tapRelativeTo(anchor: Locator, dx: number, dy = 0) {
    const b = await anchor.boundingBox();
    await this.screen.tap(Math.round(b.x + dx * b.height), Math.round(b.y + b.height / 2 + dy * b.height));
  }

  /** Tap the selection circle at the right edge of a list row identified by its text. */
  async tapRowEnd(rowText: Locator) {
    const b = await rowText.boundingBox();
    const width = await this.screenWidth();
    await this.screen.tap(Math.round(width * 0.9), Math.round(b.y + b.height / 2));
  }

  /** Screen width in the same units as boundingBox(), taken from the root view. */
  async screenWidth(): Promise<number> {
    const roots = await this.screen.viewTree();
    return Math.max(...roots.map((n) => n.bounds.x + n.bounds.width));
  }

  /** Tap the centre of an element by coordinates (when a text tap does not reach the button). */
  async tapCenter(locator: Locator) {
    const b = await locator.boundingBox();
    await this.screen.tap(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2));
  }

  /** Fixed wait: only for asserting that something does NOT happen. */
  async pause(ms: number) {
    await new Promise((r) => setTimeout(r, ms));
  }

  async takeScreenshot(name: string) {
    await this.screen.screenshot({ path: `test-results/screenshots/${name}.png` });
  }
}
