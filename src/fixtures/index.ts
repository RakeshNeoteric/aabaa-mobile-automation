import { test as base, expect } from '@mobilewright/test';
import { LanguagePage } from '../pages/kut/language.page';
import { LoginPage } from '../pages/kut/login.page';
import { OtpPage } from '../pages/kut/otp.page';
import { SignupPage } from '../pages/kut/signup.page';
import { AabaaNumberPage } from '../pages/kut/aabaa-number.page';
import { HomePage } from '../pages/kut/home.page';
import { TudsTabPage } from '../pages/kut/tuds-tab.page';
import {
  AddTudsPage, HouseDetailsPage, InviteNeighboursPage, KutcomDetailsPage, KutcomHomePage,
  KutcomLocationPage, KutcomSlotRulesPage, KutcomWelcomePage, NearbyKutcomsPage,
  SideMenuPage, KutcomPreviewPage, JoinHouseDetailsPage, JoinWelcomePage,
} from '../pages/kut/kutcom.pages';
import { env } from '../../config/env';
import { platformOf, resetApp } from '../support/device';
import { allowNotificationsIfAsked, setCurrentPlatform } from '../support/system-alerts';
import { readSession, writeSession } from './session';
import { onboardNewUser, type NewUser } from '../flows/onboarding';
import { L10nScreen, loginInLanguage } from '../flows/l10n';
import type { Lang } from '../l10n';

type Options = {
  /** Language under test (set per project: android-en, android-te, …). */
  lang: Lang;
};

type Fixtures = {
  /** Auto: tells shared helpers which platform this test runs on. */
  platformState: void;
  /** Locators by translation key in the language under test. */
  l10n: L10nScreen;
  appPackage: string;
  /** Clear app data and relaunch, so the test starts on the first-launch screen. */
  freshApp: void;
  /**
   * The test account (TEST_USER_PHONE) is logged in and the app is on Home.
   * Reuses the existing session; logs in only if the device has no session or another account's.
   */
  testUser: { phone: string };
  /** A brand-new random user, signed up and on Home (for signup scenarios / fresh free slots). */
  newUser: NewUser;
  languagePage: LanguagePage;
  loginPage: LoginPage;
  otpPage: OtpPage;
  signupPage: SignupPage;
  aabaaNumberPage: AabaaNumberPage;
  homePage: HomePage;
  tudsTab: TudsTabPage;
  slotRules: KutcomSlotRulesPage;
  kutcomLocation: KutcomLocationPage;
  nearbyKutcoms: NearbyKutcomsPage;
  kutcomDetails: KutcomDetailsPage;
  houseDetails: HouseDetailsPage;
  inviteNeighbours: InviteNeighboursPage;
  addTuds: AddTudsPage;
  kutcomWelcome: KutcomWelcomePage;
  kutcomHome: KutcomHomePage;
  sideMenu: SideMenuPage;
  kutcomPreview: KutcomPreviewPage;
  joinHouse: JoinHouseDetailsPage;
  joinWelcome: JoinWelcomePage;
};

/**
 * Custom `test` with page objects as fixtures, so tests can do:
 *   test('...', async ({ freshApp, loginPage }) => { ... })
 * Add a fixture here whenever you add a page object.
 */
export const test = base.extend<Fixtures & Options>({
  lang: ['en', { option: true }],
  platformState: [async ({}, use, testInfo) => { setCurrentPlatform(platformOf(testInfo)); await use(); }, { auto: true }],
  l10n: async ({ screen, lang }, use) => use(new L10nScreen(screen, lang)),

  /** App id for the platform under test (Android package / iOS bundle id). */
  appPackage: async ({}, use, testInfo) =>
    use((platformOf(testInfo) === 'ios' ? env.ios.bundleId : env.android.bundleId) ?? ''),

  freshApp: async ({ device, appPackage }, use, testInfo) => {
    await resetApp(platformOf(testInfo), device, appPackage); // also re-grants permissions + GPS
    await device.launchApp(appPackage);
    writeSession(null);
    await use();
  },

  testUser: async ({ device, appPackage, l10n, lang, screen }, use, testInfo) => {
    const phone = env.testUser.phone;
    if (!phone || !env.testUser.otp) throw new Error('Set TEST_USER_PHONE and TEST_USER_OTP in .env');

    // The device fixture has just relaunched the app (data kept). Wait for whatever it opens on.
    const [, tudsTab] = l10n.tabs();
    const landed = tudsTab.or(l10n.keyOrEnglish('selectAppLanguage')).or(l10n.keyOrEnglish('enterMobileNumberToLoginSignup'));
    await expect(landed.first()).toBeVisible({ timeout: 90_000 });
    const onHome = await tudsTab.isVisible().catch(() => false);
    const session = readSession();

    if (!(onHome && session.phone === phone && session.lang === lang)) {
      // No session, another account's, or another language: start clean and log in once.
      await resetApp(platformOf(testInfo), device, appPackage);
      await device.launchApp(appPackage);
        await loginInLanguage(l10n, phone, env.testUser.otp);
      writeSession(phone, lang);
      testInfo.annotations.push({ type: 'session', description: `logged in (${lang})` });
    } else {
      testInfo.annotations.push({ type: 'session', description: `reused (${lang})` });
    }
    await allowNotificationsIfAsked(screen);
    // The "Know Your Aabaa" tutorial can pop up on launch/login (up to 3 times per account).
    await l10n.dismissTutorialIfShown();
    await use({ phone });
  },

  newUser: async ({ freshApp, languagePage, loginPage, otpPage, signupPage, aabaaNumberPage, homePage }, use) => {
    const user = await onboardNewUser({ languagePage, loginPage, otpPage, signupPage, aabaaNumberPage, homePage });
    writeSession(user.mobile);
    await use(user);
  },

  languagePage: async ({ screen }, use) => use(new LanguagePage(screen)),
  loginPage: async ({ screen }, use) => use(new LoginPage(screen)),
  otpPage: async ({ screen }, use) => use(new OtpPage(screen)),
  signupPage: async ({ screen }, use) => use(new SignupPage(screen)),
  aabaaNumberPage: async ({ screen }, use) => use(new AabaaNumberPage(screen)),
  homePage: async ({ screen }, use) => use(new HomePage(screen)),
  tudsTab: async ({ screen }, use) => use(new TudsTabPage(screen)),
  slotRules: async ({ screen }, use) => use(new KutcomSlotRulesPage(screen)),
  kutcomLocation: async ({ screen }, use) => use(new KutcomLocationPage(screen)),
  nearbyKutcoms: async ({ screen }, use) => use(new NearbyKutcomsPage(screen)),
  kutcomDetails: async ({ screen }, use) => use(new KutcomDetailsPage(screen)),
  houseDetails: async ({ screen }, use) => use(new HouseDetailsPage(screen)),
  inviteNeighbours: async ({ screen }, use) => use(new InviteNeighboursPage(screen)),
  addTuds: async ({ screen }, use) => use(new AddTudsPage(screen)),
  kutcomWelcome: async ({ screen }, use) => use(new KutcomWelcomePage(screen)),
  kutcomHome: async ({ screen }, use) => use(new KutcomHomePage(screen)),
  sideMenu: async ({ screen }, use) => use(new SideMenuPage(screen)),
  kutcomPreview: async ({ screen }, use) => use(new KutcomPreviewPage(screen)),
  joinHouse: async ({ screen }, use) => use(new JoinHouseDetailsPage(screen)),
  joinWelcome: async ({ screen }, use) => use(new JoinWelcomePage(screen)),
});

export { expect, env };
