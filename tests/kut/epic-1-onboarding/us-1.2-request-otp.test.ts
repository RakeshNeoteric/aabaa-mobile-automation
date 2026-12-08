import { test, expect } from '../../../src/fixtures';
import { randomMobile } from '../../../test-data/generators';

/**
 * US-1.2 Request an OTP.
 * NOTE: the login validation messages ("Please enter the mobile number", "Mobile number cannot
 * start with 0", "Please enter a valid mobile number") are drawn on screen but are NOT in the
 * accessibility tree, so the negative tests assert that the app stays on the login screen and
 * never opens the OTP screen. Swap to text assertions once the app exposes them (Semantics).
 */
test.describe('US-1.2 request OTP', () => {
  test.beforeEach(async ({ freshApp, languagePage, loginPage }) => {
    await languagePage.expectLoaded();
    await languagePage.choose('English');
    await loginPage.expectLoaded();
  });

  test('TC-1.2.01 valid number → "OTP sent successfully" and OTP screen', async ({ loginPage, otpPage }) => {
    await loginPage.requestOtp(randomMobile());
    await expect(otpPage.sentToast).toBeVisible({ timeout: 20_000 });
    await otpPage.expectLoaded();
  });

  test('TC-1.2.02 negative: invalid numbers are rejected and never reach the OTP screen', async ({ loginPage, otpPage }) => {
    const cases = [
      { name: 'empty', value: '' },
      { name: 'starts with 0', value: '0987654321' },
      { name: 'too short (5 digits)', value: '98765' },
      { name: 'too short (9 digits)', value: '987654321' },
    ];
    for (const c of cases) {
      await test.step(`${c.name} → stays on login`, async () => {
        await loginPage.mobileField.clear();
        if (c.value) await loginPage.mobileField.fill(c.value);
        await loginPage.getOtpButton.tap();
        await expect(otpPage.header).toBeHidden({ timeout: 4_000 });
        await expect(loginPage.header).toBeVisible();
      });
    }
  });

  test('TC-1.2.03 edge: letters and symbols are filtered out of the number', async ({ loginPage }) => {
    await loginPage.typeMobile('98ab76');
    await expect(loginPage.mobileField).toHaveValue('9876');
  });

  test('TC-1.2.04 edge: input stops at 10 digits', async ({ loginPage }) => {
    await loginPage.typeMobile('987654321099');
    await expect(loginPage.mobileField).toHaveValue('9876543210');
  });
});
