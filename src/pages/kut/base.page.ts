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

  /**
   * Tap the app's own back arrow (top-left of the header). Works on iOS, which has no system
   * Back key. Finds an unlabelled Button/Image/Text in the top-left corner of the screen.
   */
  async tapInAppBack() {
    type N = { type?: string; text?: string; label?: string; bounds: { x: number; y: number; width: number; height: number }; children?: N[] };
    const roots = (await this.screen.viewTree()) as N[];
    const width = Math.max(...roots.map((n) => n.bounds.x + n.bounds.width));
    const height = Math.max(...roots.map((n) => n.bounds.y + n.bounds.height));
    const hits: N[] = [];
    const walk = (n: N) => {
      const b = n.bounds;
      const small = b.width < width * 0.2 && b.height < height * 0.1;
      const topLeft = b.x < width * 0.15 && b.y > height * 0.02 && b.y < height * 0.16;
      // Flutter icons are Text nodes holding one icon-font glyph (Unicode private-use area).
      const iconOrEmpty = /^[\uE000-\uF8FF\u{F0000}-\u{FFFFD}]*$/u.test((n.text ?? '').trim());
      if (small && topLeft && ['Button', 'Image', 'Text'].includes(n.type ?? '') && iconOrEmpty) hits.push(n);
      n.children?.forEach(walk);
    };
    roots.forEach(walk);
    const target = hits.sort((a, b) => a.bounds.y - b.bounds.y)[0];
    if (!target) throw new Error('No in-app back arrow found in the top-left corner');
    const b = target.bounds;
    await this.screen.tap(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2));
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
