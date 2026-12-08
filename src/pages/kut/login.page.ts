import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';

/** "Enter Your Mobile Number to Login / Signup" screen. */
export class LoginPage extends BasePage {
  readonly header = this.screen.getByText('Enter Your Mobile Number to Login / Signup', { exact: true });
  readonly mobileInput = this.screen.getByLabel('Enter Mobile Number');
  readonly getOtpButton = this.screen.getByText('Get OTP', { exact: true });
  /** The same input by position: its label disappears from the tree once it has a value. */
  readonly mobileField = this.screen.getByType('TextField').first();
  readonly signOutWarning = this.text('Logging in here will sign you out of any other device.');

  /** Replace whatever is in the field. */
  async typeMobile(value: string) {
    await this.mobileField.clear();
    await this.mobileField.fill(value);
  }

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
  }

  async requestOtp(mobile: string) {
    await this.mobileInput.fill(mobile, { mask: true });
    await this.getOtpButton.tap();
  }
}
