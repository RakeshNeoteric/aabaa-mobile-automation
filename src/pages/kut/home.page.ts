import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';
import { allowNotificationsIfAsked } from '../../support/system-alerts';

/** Main screen after login: AabChat tab plus bottom navigation. */
export class HomePage extends BasePage {
  // "Congratulations" sheet shown once, right after signup.
  readonly congratsTitle = this.screen.getByText('Congratulations !!!', { exact: true });
  readonly getStartedButton = this.screen.getByText('Get Started', { exact: true });

  readonly tabs = {
    aabChat: this.screen.getByText('AabChat', { exact: true }),
    tuds: this.screen.getByText('Tuds', { exact: true }),
    mySpace: this.screen.getByText('MySpace', { exact: true }),
    modules: this.screen.getByText('Modules', { exact: true }),
  };
  readonly chatWelcome = this.screen.getByText('Welcome to AabChat.', { exact: true });

  async expectLoaded() {
    await allowNotificationsIfAsked(this.screen, 3_000); // iOS asks when Home first loads
    for (const tab of Object.values(this.tabs)) {
      await expect(tab).toBeVisible({ timeout: 30_000 });
    }
  }

  async dismissCongrats() {
    await expect(this.congratsTitle).toBeVisible({ timeout: 30_000 });
    await allowNotificationsIfAsked(this.screen); // iOS prompt can sit on top of the sheet
    await this.getStartedButton.tap();
    await expect(this.congratsTitle).toBeHidden();
  }
}
