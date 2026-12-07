import type { Screen } from 'mobilewright';

/** Shared helpers for every screen of the app. */
export abstract class BasePage {
  constructor(protected readonly screen: Screen) {}

  async goBack() {
    await this.screen.goBack();
  }

  async scrollDown() {
    await this.screen.swipe('up');
  }

  async takeScreenshot(name: string) {
    await this.screen.screenshot({ path: `test-results/screenshots/${name}.png` });
  }
}
