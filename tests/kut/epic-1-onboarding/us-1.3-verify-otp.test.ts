import { test, expect, env } from '../../../src/fixtures';
import { writeSession } from '../../../src/fixtures/session';
import { randomMobile } from '../../../test-data/generators';

/** US-1.3 Verify the OTP. Dev backend: mock OTP, so every number accepts TEST_USER_OTP. */
test.describe('US-1.3 verify OTP', () => {
  test.skip(!env.testUser.otp, 'Set TEST_USER_OTP in .env');

  test.describe('OTP screen', () => {
    test.beforeEach(async ({ freshApp, languagePage, loginPage, otpPage }) => {
      await languagePage.expectLoaded();
      await languagePage.choose('English');
      await loginPage.expectLoaded();
      await loginPage.requestOtp(randomMobile());
      await otpPage.expectLoaded();
    });

    test('TC-1.3.01 shows 4 boxes, Verify OTP and a resend countdown', async ({ otpPage }) => {
      await expect(otpPage.boxes).toHaveCount(4);
      await expect(otpPage.verifyButton).toBeVisible();
      await expect(otpPage.resendTimer).toBeVisible();
    });

    test('TC-1.3.02 negative: wrong OTP → "Please enter a valid OTP"', async ({ otpPage, signupPage }) => {
      await otpPage.verify('0000');
      await expect(otpPage.invalidOtp).toBeVisible({ timeout: 15_000 });
      await expect(signupPage.header).toBeHidden();
    });

    test('TC-1.3.03 negative: incomplete OTP → "Please enter a valid OTP"', async ({ otpPage }) => {
      await otpPage.verify('12');
      await expect(otpPage.invalidOtp).toBeVisible({ timeout: 10_000 });
    });

    test('TC-1.3.04 negative: Verify with empty boxes stays on the OTP screen', async ({ otpPage, signupPage }) => {
      await otpPage.verifyButton.tap();
      await expect(signupPage.header).toBeHidden({ timeout: 4_000 });
      await expect(otpPage.header).toBeVisible();
    });

    test('TC-1.3.05 edge: "Resend OTP" appears after the countdown and resends', async ({ otpPage }) => {
      await expect(otpPage.resendButton).toBeVisible({ timeout: 45_000 });
      await otpPage.resendButton.tap();
      await expect(otpPage.resentToast).toBeVisible({ timeout: 15_000 });
      await expect(otpPage.resendTimer).toBeVisible();
    });

    test('TC-1.3.06 valid OTP for a new number → Signup', async ({ otpPage, signupPage }) => {
      await otpPage.verify(env.testUser.otp);
      await expect(otpPage.verifiedToast).toBeVisible({ timeout: 20_000 });
      await signupPage.expectLoaded();
    });
  });

  test('TC-1.3.07 valid OTP for an existing user → Home (AabChat)', async ({
    freshApp, languagePage, loginPage, otpPage, homePage, signupPage,
  }) => {
    test.skip(!env.testUser.phone, 'Set TEST_USER_PHONE (a registered number) in .env');
    await languagePage.expectLoaded();
    await languagePage.choose('English');
    await loginPage.expectLoaded();
    await loginPage.requestOtp(env.testUser.phone);
    await otpPage.expectLoaded();
    await otpPage.verify(env.testUser.otp);
    await homePage.expectLoaded();
    await expect(signupPage.header).toBeHidden();
    writeSession(env.testUser.phone); // later main-account tests reuse this login
  });
});
