import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';

/** Example page object for the screen shown after login. Update the locators for your app. */
export class HomePage extends BasePage {
  readonly welcomeText = this.screen.getByText(/welcome/i);

  async expectLoaded() {
    await expect(this.welcomeText).toBeVisible();
  }
}
