import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';

/** "Create Your aabaa Number" screen, shown after signup. */
export class AabaaNumberPage extends BasePage {
  readonly header = this.screen.getByText('Create Your aabaa Number', { exact: true });
  readonly autoGenerateButton = this.screen.getByText('Auto Generate Aabaa Number', { exact: true });
  readonly numberLabel = this.screen.getByText('Your Aabaa Number', { exact: true });
  readonly confirmButton = this.screen.getByText('Confirm', { exact: true });
  readonly addTwoDigits = this.text('Add two digits');
  readonly digitSlots = this.screen.getByType('TextField');
  readonly fillOtherDigitError = this.text('Please fill the other digit also');

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
  }

  /** The 12-digit number currently shown under "Your Aabaa Number". */
  get currentNumber() {
    return this.screen.getByText(/^\d{12}$/);
  }

  async autoGenerateAndConfirm(): Promise<string> {
    await this.autoGenerateButton.tap();
    await expect(this.currentNumber).toBeVisible();
    const number = (await this.currentNumber.getText()) ?? '';
    await this.confirmButton.tap();
    return number;
  }
}
