import { test, expect, env } from '../../../src/fixtures';
import { randomMobile, randomName } from '../../../test-data/generators';
import { loginWithOtp } from '../../../src/flows/onboarding';

/**
 * US-1.4 Sign up.
 * Only the terms error is exposed to automation. Name/email errors ("Please enter your name",
 * "Minimum 3 characters required", "Please enter a valid email address") are drawn but hidden from
 * the accessibility tree, so those cases assert "did not move on to Create Aabaa Number".
 */
test.describe('US-1.4 signup', () => {
  test.skip(!env.testUser.otp, 'Set TEST_USER_OTP in .env');

  test.beforeEach(async ({ freshApp, languagePage, loginPage, otpPage, signupPage }) => {
    await loginWithOtp({ languagePage, loginPage, otpPage }, randomMobile());
    await signupPage.expectLoaded();
    await signupPage.waitUntilInteractive();
  });

  test('TC-1.4.01 shows the signup form', async ({ signupPage }) => {
    await expect(signupPage.text('Signup')).toBeVisible();
    await expect(signupPage.text('Upload your profile picture')).toBeVisible();
    await expect(signupPage.nameInput).toBeVisible();
    await expect(signupPage.emailInput).toBeVisible();
    await expect(signupPage.termsText).toBeVisible();
  });

  test('TC-1.4.02 TC-1.4.03 TC-1.4.04 TC-1.4.05 TC-1.4.06 negative: form validation blocks Next', async ({ signupPage, aabaaNumberPage }) => {
    const stillOnSignup = async () => {
      await expect(aabaaNumberPage.header).toBeHidden({ timeout: 4_000 });
      await expect(signupPage.header).toBeVisible();
    };

    await test.step('TC-1.4.02 empty form → "Please accept the terms and conditions"', async () => {
      await signupPage.nextButton.tap();
      await expect(signupPage.termsError).toBeVisible();
      await stillOnSignup();
    });

    await test.step('TC-1.4.03 terms accepted, name empty → blocked', async () => {
      await signupPage.acceptTerms();
      await signupPage.nextButton.tap();
      await stillOnSignup();
    });

    await test.step('TC-1.4.04 name shorter than 3 characters → blocked', async () => {
      await signupPage.setName('Ab');
      await signupPage.nextButton.tap();
      await stillOnSignup();
    });

    await test.step('TC-1.4.05 two spaces between words → blocked', async () => {
      await signupPage.setName('Ravi  Kumar');
      await signupPage.nextButton.tap();
      await stillOnSignup();
    });

    await test.step('TC-1.4.06 invalid email → blocked', async () => {
      await signupPage.setName('Ravi Kumar');
      await signupPage.setEmail('bad@mail');
      await signupPage.nextButton.tap();
      await stillOnSignup();
    });
  });

  test('TC-1.4.07 edge: digits and symbols are filtered out of the name', async ({ signupPage }) => {
    await signupPage.setName('Ravi123');
    await expect(signupPage.nameField).toHaveValue('Ravi');
  });

  test('TC-1.4.08 valid name + optional email + terms → Create Aabaa Number', async ({ signupPage, aabaaNumberPage }) => {
    await signupPage.fillAndSubmit(randomName(), `qa.${Date.now()}@example.com`);
    await aabaaNumberPage.expectLoaded();
  });
});
