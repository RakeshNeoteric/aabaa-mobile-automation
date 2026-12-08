import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';

/**
 * "Please Enter OTP" screen: 4 unlabeled boxes, one digit each.
 * Typing the whole code into the first box auto-advances through the rest.
 * TODO(app): add Semantics(identifier: 'otp_box_0'...) so this doesn't rely on order.
 */
export class OtpPage extends BasePage {
  readonly header = this.screen.getByText('Please Enter OTP', { exact: true });
  readonly sentToast = this.screen.getByText('OTP sent successfully', { exact: true });
  readonly verifiedToast = this.screen.getByText('OTP verified successfully', { exact: true });
  readonly boxes = this.screen.getByType('TextField');
  readonly verifyButton = this.screen.getByText('Verify OTP', { exact: true });
  readonly resendTimer = this.screen.getByText(/Resend in \d\d:\d\d/);
  readonly resendButton = this.text('Resend OTP');
  readonly resentToast = this.text('OTP resent successfully');
  readonly invalidOtp = this.text('Please enter a valid OTP');

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
    await expect(this.boxes).toHaveCount(4);
  }

  /**
   * One digit per box. Typing the whole code into box 1 relies on auto-advance, which drops a
   * digit on iOS (focus moves while keys are still arriving). Longer values (e.g. "11112") type
   * the extra characters into the last box, so max-length checks still work.
   */
  async enterOtp(otp: string) {
    const chars = [...otp];
    for (let i = 0; i < chars.length; i++) {
      const box = this.boxes.nth(Math.min(i, 3));
      await box.fill(i < 3 ? chars[i] : chars.slice(3).join(''), { mask: true });
      if (i >= 3) break;
    }
  }

  async verify(otp: string) {
    await this.enterOtp(otp);
    await this.verifyButton.tap();
  }
}
