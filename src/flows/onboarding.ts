import { expect } from '@mobilewright/test';
import type { LanguagePage } from '../pages/kut/language.page';
import type { LoginPage } from '../pages/kut/login.page';
import type { OtpPage } from '../pages/kut/otp.page';
import type { SignupPage } from '../pages/kut/signup.page';
import type { AabaaNumberPage } from '../pages/kut/aabaa-number.page';
import type { HomePage } from '../pages/kut/home.page';
import type { TudsTabPage } from '../pages/kut/tuds-tab.page';
import type { KutcomHomePage } from '../pages/kut/kutcom.pages';
import { env } from '../../config/env';
import { randomMobile, randomName } from '../../test-data/generators';

type Pages = {
  languagePage: LanguagePage;
  loginPage: LoginPage;
  otpPage: OtpPage;
  signupPage?: SignupPage;
  aabaaNumberPage?: AabaaNumberPage;
  homePage?: HomePage;
};

/** Fresh app → English → mobile → OTP. Leaves the app on whatever follows OTP. */
export async function loginWithOtp(p: Pages, mobile: string, otp = env.testUser.otp) {
  await p.languagePage.expectLoaded();
  await p.languagePage.choose('English');
  await p.loginPage.expectLoaded();
  await p.loginPage.requestOtp(mobile);
  await p.otpPage.expectLoaded();
  await p.otpPage.verify(otp);
}

export type NewUser = { mobile: string; name: string; aabaaNumber: string };

/**
 * Full new-user onboarding (US-1.1 → US-1.5) with a random mobile + name,
 * ending on Home with the congratulations sheet dismissed.
 */
export async function onboardNewUser(p: Required<Pages>): Promise<NewUser> {
  const mobile = randomMobile();
  const name = randomName();
  await loginWithOtp(p, mobile);
  await p.signupPage.expectLoaded();
  await p.signupPage.fillAndSubmit(name);
  await p.aabaaNumberPage.expectLoaded();
  const aabaaNumber = await p.aabaaNumberPage.autoGenerateAndConfirm();
  await p.homePage.dismissCongrats();
  await p.homePage.expectLoaded();
  expect(aabaaNumber).toMatch(/^\d{12}$/);
  return { mobile, name, aabaaNumber };
}
