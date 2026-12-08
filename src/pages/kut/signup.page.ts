import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';

const TERMS_TEXT = 'I accept the Terms & Conditions of Aabaa';

/** Shown after OTP verification for a number that has no account yet. */
export class SignupPage extends BasePage {
  readonly header = this.screen.getByText("Let's get you started with Aabaa", { exact: true });
  readonly nameInput = this.screen.getByLabel('Enter your name');
  readonly emailInput = this.screen.getByLabel('Enter your email');
  readonly termsText = this.screen.getByText(TERMS_TEXT, { exact: true });
  readonly nextButton = this.screen.getByText('Next', { exact: true });
  // Position-based: labels vanish from the tree once a field has a value.
  readonly nameField = this.screen.getByType('TextField').nth(0);
  readonly emailField = this.screen.getByType('TextField').nth(1);
  readonly termsError = this.text('Please accept the terms and conditions');

  async setName(value: string) {
    await this.nameField.clear();
    if (value) await this.nameField.fill(value);
  }

  async setEmail(value: string) {
    await this.emailField.clear();
    if (value) await this.emailField.fill(value);
  }

  // Toast from the OTP screen; it blurs and blocks this screen for a few seconds.
  readonly otpVerifiedToast = this.screen.getByText('OTP verified successfully', { exact: true });

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
    await expect(this.nameInput).toBeVisible();
  }

  /** Wait until the screen accepts input (toast gone). */
  async waitUntilInteractive() {
    await expect(this.otpVerifiedToast).toBeHidden({ timeout: 15_000 });
  }

  /**
   * The checkbox is a bare GestureDetector (terms_checkbox.dart) with no accessibility node,
   * so we tap just left of the label text. Tapping the text itself would open the T&C link.
   * TODO(app): wrap it in Semantics(identifier: 'terms_checkbox', checked: ...) and use getByTestId.
   */
  async acceptTerms() {
    const box = await this.termsText.boundingBox();
    await this.screen.tap(Math.round(box.x - box.height * 1.1), Math.round(box.y + box.height / 2));
  }

  async fillAndSubmit(name: string, email?: string) {
    await this.waitUntilInteractive();
    await this.setName(name);
    if (email) await this.setEmail(email);
    await this.acceptTerms();
    await this.nextButton.tap();
  }
}
