import { test, expect, env } from '../../../src/fixtures';
import { randomMobile, randomName } from '../../../test-data/generators';
import { loginWithOtp } from '../../../src/flows/onboarding';

/**
 * US-1.5 Create the AABAA number.
 * Each test creates a real user on the dev backend (random mobile, "QA ..." name).
 */
test.describe('US-1.5 create Aabaa number', () => {
  test.skip(!env.testUser.otp, 'Set TEST_USER_OTP in .env');

  test.beforeEach(async ({ freshApp, languagePage, loginPage, otpPage, signupPage, aabaaNumberPage }) => {
    await loginWithOtp({ languagePage, loginPage, otpPage }, randomMobile());
    await signupPage.expectLoaded();
    await signupPage.fillAndSubmit(randomName());
    await aabaaNumberPage.expectLoaded();
  });

  test('TC-1.5.01 auto-generate → Confirm → congratulations with the same number → Home', async ({
    aabaaNumberPage, homePage,
  }) => {
    await expect(aabaaNumberPage.text('Your unique identity on Aabaa')).toBeVisible();
    const aabaaNumber = await aabaaNumberPage.autoGenerateAndConfirm();
    expect(aabaaNumber).toMatch(/^\d{12}$/);

    await expect(homePage.congratsTitle).toBeVisible({ timeout: 30_000 });
    await expect(homePage.text('Welcome to the Aabaa family')).toBeVisible();
    await expect(homePage.text(aabaaNumber)).toBeVisible();

    await homePage.dismissCongrats();
    await homePage.expectLoaded();
    await expect(homePage.chatWelcome).toBeVisible();
  });

  test('TC-1.5.02 negative: only one manual digit → "Please fill the other digit also"', async ({ aabaaNumberPage, homePage }) => {
    await expect(aabaaNumberPage.addTwoDigits).toBeVisible();
    await aabaaNumberPage.digitSlots.nth(0).fill('5');
    await aabaaNumberPage.confirmButton.tap();
    await expect(aabaaNumberPage.fillOtherDigitError).toBeVisible({ timeout: 10_000 });
    await expect(homePage.congratsTitle).toBeHidden();
  });

  test('TC-1.5.03 edge: Confirm without choosing accepts the pre-filled number', async ({ aabaaNumberPage, homePage }) => {
    // The user story expects "Please create your Aabaa number" here, but the screen pre-fills
    // a number, so Confirm goes straight through. This test pins the CURRENT behaviour.
    await expect(aabaaNumberPage.currentNumber).toBeVisible();
    const shown = (await aabaaNumberPage.currentNumber.getText()) ?? '';
    await aabaaNumberPage.confirmButton.tap();
    await expect(homePage.congratsTitle).toBeVisible({ timeout: 30_000 });
    await expect(homePage.text(shown)).toBeVisible();
  });
});
