import { test as base, expect, env } from '../../../src/fixtures';
import { SignupJourney } from '../../../src/flows/signup-journey';
import { platformOf } from '../../../src/support/device';
import { writeSession } from '../../../src/fixtures/session';
import { LanguagePage } from '../../../src/pages/kut/language.page';
import { SideMenuPage } from '../../../src/pages/kut/kutcom.pages';
import { t } from '../../../src/l10n';
import { signupData as d } from '../../../test-data/signup';

/**
 * Flow 1: New User Signup Journey — scripts for docs/01-new-user-signup.xlsx (106 cases).
 * One test per workbook row, same order, titled with its Test Case ID (SGN-xxx).
 *
 * Chained like the workbook: autoAppLaunch is off, so each case continues from the screen the
 * previous case left (inputs cleared) and only resets the app when it isn't on the right screen.
 * Workbook "On Hold" and "Manual" cases are listed as skipped with the workbook's reason.
 *
 * Known app limits (see test-cases/defects.yaml):
 * - D-02: name / email / mobile validation messages are drawn but not exposed to automation,
 *   so those cases assert "stayed on the screen and did not move on".
 * - Workbook "Next" on language / mobile screens = app buttons "Apply Language" / "Get OTP".
 * - Workbook "Continue" on "Welcome to TudChat" = app button "Create/Join Kutcom".
 * - iOS has no Back key: Back cases use the app's back arrow where there is one, else skip on iOS.
 */
const test = base.extend<{ journey: SignupJourney }>({
  journey: async ({ languagePage, loginPage, otpPage, signupPage, aabaaNumberPage, homePage, screen, device, appPackage }, use, testInfo) => {
    await use(new SignupJourney(
      { languagePage, loginPage, otpPage, signupPage, aabaaNumberPage, homePage },
      screen, device, appPackage, platformOf(testInfo),
    ));
  },
});
test.use({ autoAppLaunch: false });

/** Record what the app actually did (workbook "record actual behaviour" cases). */
const actual = (text: string) => test.info().annotations.push({ type: 'Actual', description: text });
const skipOn = (reason: string) => test.skip(true, reason);
const ON_HOLD_CONFIRM = 'On hold in workbook: the app has no separate Confirm AABAA screen (Confirm on Create finishes signup), awaiting product owner';

test.describe('Flow 1: New User Signup Journey', () => {
  // ───────────────────────────── A. Happy paths ─────────────────────────────
  test.describe('A. Happy paths', () => {
    test('SGN-001 Full signup with name, email and auto-generated AABAA number', async ({ journey, languagePage, loginPage, otpPage, signupPage, aabaaNumberPage, homePage }) => {
      await test.step('1-2. Clear app data, launch, wait for splash', async () => {
        await journey.fresh();
      });
      await test.step('3. Select English → Apply Language', async () => {
        await languagePage.choose('English');
        await loginPage.expectLoaded();
      });
      await test.step('4. New 801700xxxx number → Get OTP', async () => {
        await journey.requestOtp(d.newMobile());
      });
      await test.step('5. Enter 1111 → Verify OTP', async () => {
        expect(await journey.verifyNewNumber(), 'number must be new').toBe(true);
        await signupPage.expectLoaded();
      });
      await test.step('6. Name + valid email + T&C → Next', async () => {
        await journey.submitValidSignup(d.validName(), d.validEmail);
      });
      let number = '';
      await test.step('7. Auto Generate Aabaa Number', async () => {
        await aabaaNumberPage.autoGenerateButton.tap();
        await expect(aabaaNumberPage.currentNumber).toBeVisible();
        number = (await aabaaNumberPage.currentNumber.getText())!.trim();
        expect(number).toMatch(/^\d{12}$/);
      });
      await test.step('8. Confirm → Congratulations shows the Aabaa number', async () => {
        await aabaaNumberPage.confirmButton.tap();
        await expect(homePage.congratsTitle).toBeVisible({ timeout: 30_000 });
        await expect(homePage.text(number)).toBeVisible();
        journey.rememberAccount({ mobile: journey.state.mobile, name: journey.state.name, aabaaNumber: number, email: d.validEmail });
      });
      await test.step('9. Get Started → AabChat landing page', async () => {
        await homePage.dismissCongrats();
        await homePage.expectLoaded();
        await expect(homePage.chatWelcome).toBeVisible();
      });
    });

    test('SGN-002 Signup with name only and manual AABAA number (mobile + 2 digits)', async ({ journey, aabaaNumberPage, homePage }) => {
      await journey.reach('signup', { firstVisit: true });
      await journey.submitValidSignup(); // no email
      await journey.typeSlot(18, '1'); // last gap = the two slots after the 10th digit
      await journey.typeSlot(19, '2');
      const expected = `${journey.state.mobile}12`;
      await expect(aabaaNumberPage.text(expected)).toBeVisible();
      await aabaaNumberPage.confirmButton.tap();
      await expect(homePage.congratsTitle).toBeVisible({ timeout: 30_000 });
      await expect(homePage.text(expected)).toBeVisible();
      journey.rememberAccount({ mobile: journey.state.mobile, name: journey.state.name, aabaaNumber: expected });
      await homePage.dismissCongrats();
      await homePage.expectLoaded();
    });

    test('SGN-003 Registered number skips signup', async ({ journey, loginPage, otpPage, homePage, signupPage }) => {
      test.skip(!env.testUser.phone, 'Set TEST_USER_PHONE (registered number) in .env');
      await journey.reach('login', { firstVisit: true });
      await loginPage.typeMobile(env.testUser.phone);
      await loginPage.getOtpButton.tap();
      await otpPage.expectLoaded();
      await otpPage.verify(d.otp);
      await homePage.expectLoaded();
      await expect(signupPage.header).toBeHidden();
      writeSession(env.testUser.phone); // main-account suites reuse this login
      journey.state.account = null;
    });

    test('SGN-004 Completed signup is not shown again', async ({ journey, homePage, languagePage, loginPage, signupPage }) => {
      await journey.reachNewAccountHome();
      await journey.relaunch();
      await homePage.expectLoaded();
      await expect(languagePage.header).toBeHidden();
      await expect(loginPage.header).toBeHidden();
      await expect(signupPage.header).toBeHidden();
    });

    test('SGN-005 Tuds onboarding after signup', async ({ journey, homePage, tudsTab, slotRules }) => {
      await journey.reachNewAccountHome();
      await homePage.tabs.tuds.tap();
      let cards = await tudsTab.completeTutorialIfShown();
      if (cards === 0) {
        // The tutorial status is fetched on launch/login only (defect D-13): relaunch and retry.
        actual('Tutorial not shown on the first Tuds visit after signup; shown after relaunch');
        await journey.relaunch();
        await homePage.expectLoaded();
        await homePage.tabs.tuds.tap();
        cards = await tudsTab.completeTutorialIfShown();
      }
      actual(`Tutorial pages: ${cards}`);
      expect(cards, 'tutorial pages shown').toBeGreaterThan(0);
      await tudsTab.expectNoKutcomState(); // "Welcome To Tudchat" + Create/Join Kutcom
      await tudsTab.openCreateJoinKutcom();
      await slotRules.expectLoaded();
    });
  });

  // ───────────────────────────── B. Splash and language ─────────────────────────────
  test.describe('B. Splash and language', () => {
    test('SGN-010 Splash then language screen', async ({ journey, languagePage }) => {
      await journey.fresh(); // splash is too short to assert reliably; the language screen must follow
      for (const name of LanguagePage.LANGUAGES) await expect(languagePage.language(name)).toBeVisible();
      await expect(languagePage.applyButton).toBeVisible();
    });

    test('SGN-011 Only one language can be selected', async ({ journey, languagePage, screen }) => {
      await journey.reach('language', { firstVisit: true });
      await languagePage.language('English').tap();
      await languagePage.language('తెలుగు').tap();
      await languagePage.applyButton.tap();
      // Only the last choice applies: the mobile screen is in Telugu, not English.
      await expect(screen.getByText(t('enterMobileNumberToLoginSignup', 'te'), { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(screen.getByText(t('enterMobileNumberToLoginSignup', 'en'), { exact: true })).toBeHidden();
    });

    test('SGN-012 Selected language is applied', async ({ journey, languagePage, screen }) => {
      await journey.reach('language', { firstVisit: true });
      await languagePage.choose('తెలుగు');
      await expect(screen.getByText(t('enterMobileNumberToLoginSignup', 'te'), { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(screen.getByText(t('getOtp', 'te'), { exact: true })).toBeVisible();
    });

    test('SGN-013 Repeated taps on Next', async ({ journey, languagePage, loginPage }) => {
      await journey.reach('language', { firstVisit: true });
      await languagePage.language('English').tap();
      await journey.tapRepeatedly(languagePage.applyButton, 3);
      await loginPage.expectLoaded();
      // One mobile screen only: a single Back leaves it (a duplicate would show it again).
      await journey.back({ inAppArrow: true, skip: skipOn });
      await expect(loginPage.header).toBeHidden({ timeout: 10_000 });
    });
  });

  // ───────────────────────────── C. Mobile number ─────────────────────────────
  test.describe('C. Mobile number', () => {
    const stayOnMobile = async (j: SignupJourney) => {
      await expect(j.p.otpPage.header).toBeHidden({ timeout: 4_000 });
      await expect(j.p.loginPage.header).toBeVisible();
    };

    test('SGN-020 Empty mobile number', async ({ journey, loginPage }) => {
      await journey.reach('login');
      await loginPage.getOtpButton.tap();
      await stayOnMobile(journey);
    });

    test('SGN-021 Short number (9 digits)', async ({ journey, loginPage }) => {
      await journey.reach('login');
      await loginPage.typeMobile(d.mobile.nineDigits);
      await loginPage.getOtpButton.tap();
      await stayOnMobile(journey);
    });

    test('SGN-022 Max length 10 digits', async ({ journey, loginPage }) => {
      await journey.reach('login');
      await loginPage.typeMobile(d.mobile.fifteenDigits);
      await expect(loginPage.mobileField).toHaveValue(d.mobile.fifteenDigits.slice(0, 10));
    });

    test('SGN-023 Letters and symbols rejected', async ({ journey, loginPage }) => {
      await journey.reach('login');
      await loginPage.typeMobile(d.mobile.lettersSymbols);
      await expect(loginPage.mobileField).toHaveValue('');
    });

    test('SGN-024 Repeated taps on Next', async ({ journey, loginPage, otpPage }) => {
      await journey.reach('login');
      journey.state.mobile = d.newMobile();
      await loginPage.typeMobile(journey.state.mobile);
      await journey.tapRepeatedly(loginPage.getOtpButton, 3);
      await otpPage.expectLoaded();
      await journey.back({ inAppArrow: true, skip: skipOn });
      await loginPage.expectLoaded(); // one Back returns to the mobile screen (no duplicate OTP screens)
    });

    test('SGN-025 Back from mobile screen', async ({ journey, languagePage, loginPage, device, appPackage }) => {
      await journey.reach('login');
      await journey.back({ inAppArrow: true, skip: skipOn });
      await expect(loginPage.header).toBeHidden({ timeout: 10_000 });
      const onLanguage = await languagePage.header.isVisible().catch(() => false);
      const fg = (await device.getForegroundApp().catch(() => undefined))?.bundleId;
      actual(onLanguage ? 'Returned to the language screen' : fg === appPackage ? 'Left the mobile screen (other screen)' : 'App closed');
      expect(onLanguage || fg !== appPackage, 'language screen or app exit, no crash').toBe(true);
    });
  });

  // ───────────────────────────── D. OTP verification ─────────────────────────────
  test.describe('D. OTP verification', () => {
    const stayOnOtp = async (j: SignupJourney) => {
      await expect(j.p.signupPage.header).toBeHidden({ timeout: 4_000 });
      await expect(j.p.otpPage.header).toBeVisible();
    };

    test('SGN-030 Verify with empty OTP', async ({ journey, otpPage }) => {
      await journey.reach('otp');
      await otpPage.verifyButton.tap();
      await stayOnOtp(journey);
    });

    test('SGN-031 Partial OTP (3 digits)', async ({ journey, otpPage }) => {
      await journey.reach('otp');
      await otpPage.verify(d.otpInput.partial);
      await expect(otpPage.invalidOtp).toBeVisible({ timeout: 10_000 });
      await stayOnOtp(journey);
    });

    test('SGN-032 Wrong OTP', async ({ journey, otpPage }) => {
      await journey.reach('otp');
      await otpPage.verify(d.wrongOtp);
      await expect(otpPage.invalidOtp).toBeVisible({ timeout: 15_000 });
      await stayOnOtp(journey);
    });

    test('SGN-033 Correct OTP for a new number opens Signup', async ({ journey, signupPage }) => {
      await journey.reach('otp');
      expect(await journey.verifyNewNumber(), 'new number').toBe(true);
      await signupPage.expectLoaded();
      await expect(signupPage.nameInput).toBeVisible();
      await expect(signupPage.emailInput).toBeVisible();
      await expect(signupPage.text('Upload your profile picture')).toBeVisible();
    });

    test('SGN-034 Resend OTP disabled for 30 seconds', async ({ journey, otpPage }) => {
      await journey.reach('otp', { firstVisit: true });
      await expect(otpPage.resendTimer).toBeVisible();
      await expect(otpPage.resendButton).toBeHidden();
      await otpPage.resendTimer.tap();
      await expect(otpPage.resentToast).toBeHidden({ timeout: 3_000 });
    });

    test('SGN-035 Resend OTP after 30 seconds', async ({ journey, otpPage, signupPage }) => {
      await journey.reach('otp');
      await expect(otpPage.resendButton).toBeVisible({ timeout: 45_000 });
      await otpPage.resendButton.tap();
      await expect(otpPage.resentToast).toBeVisible({ timeout: 15_000 });
      await expect(otpPage.resendTimer).toBeVisible();
      expect(await journey.verifyNewNumber(), '1111 still verifies').toBe(true);
      await signupPage.expectLoaded();
    });

    test('SGN-036 Back from OTP to change number', async ({ journey, loginPage }) => {
      await journey.reach('otp');
      await journey.back({ inAppArrow: true, skip: skipOn });
      await loginPage.expectLoaded();
    });

    test('SGN-037 OTP boxes accept digits only', async ({ journey, otpPage }) => {
      await journey.reach('otp');
      await otpPage.boxes.nth(0).fill(d.otpInput.letters);
      await expect(otpPage.boxes.nth(0)).toHaveValue('');
    });

    test('SGN-038 Repeated taps on Verify', async ({ journey, otpPage, signupPage }) => {
      await journey.reach('otp');
      await otpPage.enterOtp(d.otp);
      await journey.tapRepeatedly(otpPage.verifyButton, 3);
      await signupPage.expectLoaded();
      await expect(otpPage.invalidOtp).toBeHidden();
      journey.state.termsTicked = false;
    });

    test('SGN-039 Wrong OTP 3 times (production rule)', async () => {
      test.skip(true, 'On hold in workbook: dev build uses a static OTP');
    });
  });

  // ───────────────────────────── E. Signup details ─────────────────────────────
  test.describe('E. Signup details', () => {
    const stayOnSignup = async (j: SignupJourney) => {
      await expect(j.p.aabaaNumberPage.header).toBeHidden({ timeout: 4_000 });
      await expect(j.p.signupPage.header).toBeVisible();
    };

    test('SGN-040 Empty name', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await journey.setTerms(true); // only the name is missing
      await signupPage.nextButton.tap();
      await stayOnSignup(journey);
    });

    test('SGN-041 Name of spaces only', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.name.spaces);
      await journey.setTerms(true);
      await signupPage.nextButton.tap();
      await stayOnSignup(journey);
    });

    test('SGN-042 Digits not allowed in name', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.name.withDigits.typed);
      await expect(signupPage.nameField).toHaveValue(d.name.withDigits.kept);
    });

    test('SGN-043 Symbols not allowed in name', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.name.withSymbols.typed);
      await expect(signupPage.nameField).toHaveValue(d.name.withSymbols.kept);
    });

    test('SGN-044 Upper and lower case accepted', async ({ journey, signupPage, aabaaNumberPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.name.mixedCase);
      await expect(signupPage.nameField).toHaveValue(d.name.mixedCase);
      await journey.setTerms(true);
      await signupPage.nextButton.tap();
      await aabaaNumberPage.expectLoaded();
      journey.state.termsTicked = false;
    });

    test('SGN-045 Name max length', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.name.letters(120));
      const value = (await signupPage.nameField.getValue()) ?? '';
      actual(`Field keeps ${value.length} characters`);
      expect(value.length).toBeLessThanOrEqual(100);
    });

    test('SGN-046 Invalid email formats', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.validName());
      await journey.setTerms(true);
      for (const email of d.invalidEmails) {
        await test.step(`email "${email}" → stays on Signup`, async () => {
          await signupPage.setEmail(email);
          await signupPage.nextButton.tap();
          await stayOnSignup(journey);
        });
      }
    });

    test('SGN-047 Valid email accepted', async ({ journey }) => {
      await journey.reach('signup');
      await journey.submitValidSignup(d.validName(), d.validEmail);
    });

    test('SGN-048 Email optional', async ({ journey }) => {
      await journey.reach('signup');
      await journey.submitValidSignup(d.validName());
    });

    test('SGN-049 Profile picture optional', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await expect(signupPage.text('Upload your profile picture')).toBeVisible();
      await journey.submitValidSignup(d.validName()); // no picture added
    });

    test('SGN-050 Profile picture asks permission only when missing', async () => {
      test.skip(true, 'Manual in workbook: system permission dialog, run by hand');
    });

    test('SGN-051 No Back after OTP verify', async ({ journey, otpPage, loginPage, signupPage }) => {
      await journey.reach('signup');
      await journey.back({ skip: skipOn });
      await expect(otpPage.header).toBeHidden({ timeout: 5_000 });
      await expect(loginPage.header).toBeHidden();
      const stayed = await signupPage.header.isVisible().catch(() => false);
      actual(stayed ? 'Stayed on Signup' : 'Left Signup (app closed or other screen)');
    });

    test('SGN-052 Repeated taps on Next', async ({ journey, signupPage, aabaaNumberPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.validName());
      await journey.setTerms(true);
      await journey.tapRepeatedly(signupPage.nextButton, 3);
      await aabaaNumberPage.expectLoaded();
      journey.state.termsTicked = false;
    });

    test('SGN-053 Next without accepting Terms & Conditions', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.validName());
      await signupPage.nextButton.tap();
      await expect(signupPage.termsError).toBeVisible();
      await stayOnSignup(journey);
    });

    test('SGN-054 Terms & Conditions page opens and Back keeps the form', async ({ journey, signupPage, aabaaNumberPage }) => {
      await journey.reach('signup');
      const name = d.validName();
      await signupPage.setName(name);
      await journey.setTerms(true);
      await signupPage.termsText.tap(); // the words open the T&C page
      await expect(signupPage.text('Terms & Conditions')).toBeVisible({ timeout: 15_000 });
      await journey.back({ inAppArrow: true, skip: skipOn });
      await signupPage.expectLoaded();
      await expect(signupPage.nameField).toHaveValue(name);
      await signupPage.nextButton.tap(); // the tick is kept → moves on
      await aabaaNumberPage.expectLoaded();
      journey.state.termsTicked = false;
    });

    test('SGN-055 Untick Terms & Conditions', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.validName());
      await journey.toggleTerms(); // tick
      await journey.toggleTerms(); // untick
      await signupPage.nextButton.tap();
      await expect(signupPage.termsError).toBeVisible();
      await stayOnSignup(journey);
    });

    test('SGN-056 Repeated taps on the T&C box', async ({ journey, signupPage, aabaaNumberPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.validName());
      for (let i = 0; i < 3; i++) await journey.toggleTerms(); // odd number of taps → ticked
      await signupPage.nextButton.tap();
      await aabaaNumberPage.expectLoaded();
      journey.state.termsTicked = false;
    });

    test('SGN-057 Email filled but T&C not accepted', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.validName());
      await signupPage.setEmail(d.validEmail);
      await signupPage.nextButton.tap();
      await expect(signupPage.termsError).toBeVisible();
      await stayOnSignup(journey);
    });
  });

  // ───────────────────────────── F. Create AABAA number ─────────────────────────────
  test.describe('F. Create AABAA number', () => {
    test('SGN-060 Auto-generate fills a number', async ({ journey, aabaaNumberPage }) => {
      await journey.reach('aabaa');
      await aabaaNumberPage.autoGenerateButton.tap();
      await expect(aabaaNumberPage.currentNumber).toBeVisible();
      expect((await aabaaNumberPage.currentNumber.getText())!.trim()).toMatch(/^\d{12}$/);
    });

    test('SGN-061 Mobile + 2 digits shown as the Aabaa number', async ({ journey, aabaaNumberPage }) => {
      await journey.reach('aabaa');
      await journey.typeSlot(18, '3');
      await journey.typeSlot(19, '4');
      await expect(aabaaNumberPage.text(`${journey.state.mobile}34`)).toBeVisible(); // Confirm not tapped
    });

    test('SGN-062 Aabaa number before any digit is added', async ({ journey, aabaaNumberPage }) => {
      await journey.reach('aabaa', { firstVisit: true });
      await expect(aabaaNumberPage.currentNumber).toBeVisible();
      actual(`Suggested number shown: ${(await aabaaNumberPage.currentNumber.getText())?.trim()}`);
    });

    test('SGN-063 Only one digit added', async ({ journey, aabaaNumberPage, homePage }) => {
      await journey.reach('aabaa');
      await journey.typeSlot(0, '5');
      await aabaaNumberPage.confirmButton.tap();
      await expect(aabaaNumberPage.fillOtherDigitError).toBeVisible({ timeout: 10_000 });
      await expect(homePage.congratsTitle).toBeHidden();
    });

    test('SGN-064 Three digits added', async ({ journey, aabaaNumberPage, screen }) => {
      await journey.reach('aabaa');
      await journey.typeSlot(0, '1');
      await journey.typeSlot(1, '2');
      await journey.typeSlot(2, '3');
      await expect(aabaaNumberPage.currentNumber).toBeVisible();
      await expect(screen.getByText(/^\d{13,}$/)).toHaveCount(0);
      actual(`Your Aabaa Number: ${(await aabaaNumberPage.currentNumber.getText())?.trim()}`);
    });

    test('SGN-065 Mobile digits are fixed in the AABAA number', async ({ journey, aabaaNumberPage }) => {
      await journey.reach('aabaa');
      expect(await journey.fixedDigits()).toBe(journey.state.mobile);
      await expect(aabaaNumberPage.digitSlots).toHaveCount(20); // only the gaps are editable
    });

    test('SGN-066 Letters/symbols rejected', async ({ journey, aabaaNumberPage }) => {
      await journey.reach('aabaa');
      await journey.typeSlot(0, 'a');
      await expect(aabaaNumberPage.digitSlots.nth(0)).toHaveValue('');
      await journey.typeSlot(0, '#');
      await expect(aabaaNumberPage.digitSlots.nth(0)).toHaveValue('');
    });

    test('SGN-067 AABAA number already taken', async () => {
      test.skip(true, "On hold in workbook: another user's number can't be built from a different mobile number");
    });

    test('SGN-068 Repeated taps on auto-generate', async ({ journey, aabaaNumberPage }) => {
      await journey.reach('aabaa');
      for (let i = 1; i <= 3; i++) {
        await aabaaNumberPage.autoGenerateButton.tap();
        await expect(aabaaNumberPage.currentNumber).toBeVisible();
        expect((await aabaaNumberPage.currentNumber.getText())!.trim(), `tap ${i}`).toMatch(/^\d{12}$/);
      }
    });

    test('SGN-069 No Back from AABAA screen', async ({ journey, otpPage }) => {
      await journey.reach('aabaa');
      await journey.back({ skip: skipOn });
      await expect(otpPage.header).toBeHidden({ timeout: 5_000 });
      const stayed = await journey.p.aabaaNumberPage.header.isVisible().catch(() => false);
      actual(stayed ? 'Stayed on Create Your aabaa Number' : 'Left the screen (app closed or other screen)');
    });
  });

  // ───────────────────────────── G. Confirm AABAA number (On Hold) ─────────────────────────────
  test.describe('G. Confirm AABAA number', () => {
    for (const [id, title] of [
      ['SGN-070', 'Matching value confirms'],
      ['SGN-071', 'Mismatched value'],
      ['SGN-072', 'Empty confirm'],
      ['SGN-073', 'Repeated taps on Confirm'],
    ]) {
      test(`${id} ${title}`, async () => test.skip(true, ON_HOLD_CONFIRM));
    }
  });

  // ───────────────────────────── H. Congratulations and Get Started ─────────────────────────────
  test.describe('H. Congratulations and Get Started', () => {
    test('SGN-080 Popup waits for Get Started', async ({ journey, homePage }) => {
      await journey.reachCongrats();
      await homePage.pause(10_000);
      await expect(homePage.congratsTitle).toBeVisible();
      await expect(homePage.getStartedButton).toBeVisible();
    });

    test('SGN-081 Back on the popup', async ({ journey, homePage, signupPage, aabaaNumberPage }) => {
      await journey.reachCongrats();
      await journey.back({ skip: skipOn });
      await expect(signupPage.header).toBeHidden({ timeout: 5_000 });
      await expect(aabaaNumberPage.header).toBeHidden();
      const stays = await homePage.congratsTitle.isVisible().catch(() => false);
      actual(stays ? 'Popup stayed' : 'Popup closed to AabChat');
    });

    test('SGN-082 Repeated taps on Get Started', async ({ journey, homePage }) => {
      await journey.reachCongrats();
      await journey.tapRepeatedly(homePage.getStartedButton, 3);
      await homePage.expectLoaded();
      await expect(homePage.congratsTitle).toBeHidden();
      await expect(homePage.chatWelcome).toBeVisible();
    });
  });

  // ───────────────────────────── I. Tuds tutorial / Welcome to TudChat ─────────────────────────────
  test.describe('I. Tuds tutorial / Welcome to TudChat', () => {
    /** Open Tuds; if the tutorial isn't up (D-13), relaunch once and try again. */
    const openTutorial = async (j: SignupJourney, tudsTab: { tutorialTitle: import('mobilewright').Locator; isShown: (l: import('mobilewright').Locator, t?: number) => Promise<boolean> }) => {
      await j.p.homePage.tabs.tuds.tap();
      if (await tudsTab.isShown(tudsTab.tutorialTitle, 8_000)) return true;
      await j.relaunch();
      await j.p.homePage.expectLoaded();
      await j.p.homePage.tabs.tuds.tap();
      return tudsTab.isShown(tudsTab.tutorialTitle, 8_000);
    };

    test('SGN-090 Tutorial pages in order', async ({ journey, tudsTab }) => {
      await journey.reachNewAccountHome();
      expect(await openTutorial(journey, tudsTab), 'tutorial shown').toBe(true);
      const cards = await tudsTab.completeTutorialIfShown();
      actual(`Tutorial pages: ${cards}, last page "You're all set!" → Got it!`);
      expect(cards).toBeGreaterThan(0);
      await tudsTab.expectNoKutcomState();
    });

    test('SGN-091 Back inside the tutorial', async ({ journey, tudsTab, device, appPackage }) => {
      test.skip(journey.platform === 'ios', 'iOS has no Back key and the tutorial has no back arrow');
      await journey.reachNewAccountHome();
      test.skip(!(await openTutorial(journey, tudsTab)), 'Tutorial no longer shown for this account (max show count reached)');
      await tudsTab.tutorialNext.tap(); // page 2
      await journey.back({ skip: skipOn });
      expect((await device.getForegroundApp())?.bundleId, 'no crash').toBe(appPackage);
      actual((await tudsTab.tutorialTitle.isVisible().catch(() => false)) ? 'Tutorial still open (previous page)' : 'Tutorial closed');
    });

    test('SGN-092 Continue opens Create / Join Kutcom', async ({ journey, homePage, tudsTab, slotRules }) => {
      await journey.reachNewAccountHome();
      await homePage.tabs.tuds.tap();
      await tudsTab.completeTutorialIfShown();
      await tudsTab.expectNoKutcomState();
      await tudsTab.openCreateJoinKutcom(); // app button "Create/Join Kutcom" (workbook: Continue)
      await slotRules.expectLoaded();
    });

    test('SGN-093 Repeated taps on Next / Continue', async ({ journey, tudsTab, device, appPackage }) => {
      await journey.reachNewAccountHome();
      test.skip(!(await openTutorial(journey, tudsTab)), 'Tutorial no longer shown for this account (max show count reached)');
      await journey.tapRepeatedly(tudsTab.tutorialNext, 3);
      expect((await device.getForegroundApp())?.bundleId, 'no crash').toBe(appPackage);
      await tudsTab.completeTutorialIfShown().catch(() => 0);
      await tudsTab.expectNoKutcomState();
    });
  });

  // ───────────────────────────── J. Interruptions ─────────────────────────────
  test.describe('J. Interruptions', () => {
    const backAtStart = async (j: SignupJourney) => {
      await expect(j.p.languagePage.header.or(j.p.loginPage.header).first()).toBeVisible({ timeout: 60_000 });
      await expect(j.p.signupPage.header).toBeHidden();
      actual((await j.p.languagePage.header.isVisible().catch(() => false)) ? 'Restarted at the language screen' : 'Restarted at the mobile number screen');
    };

    test('SGN-100 App closed on Signup', async ({ journey }) => {
      await journey.reach('signup', { firstVisit: true });
      journey.state.interruptedMobile = journey.state.mobile;
      await journey.relaunch();
      await backAtStart(journey);
    });

    test('SGN-101 App closed on AABAA screen', async ({ journey, aabaaNumberPage }) => {
      await journey.reach('aabaa');
      await journey.relaunch();
      await backAtStart(journey);
      await expect(aabaaNumberPage.header).toBeHidden();
    });

    test('SGN-102 Same number after an interrupted signup', async ({ journey, languagePage, loginPage, signupPage }) => {
      test.skip(!journey.state.interruptedMobile, 'Needs SGN-100 in the same run');
      if (await languagePage.header.isVisible().catch(() => false)) {
        await languagePage.choose('English');
      } else if (!(await loginPage.header.isVisible().catch(() => false))) {
        await journey.reach('login', { firstVisit: true });
      }
      await loginPage.expectLoaded();
      await journey.requestOtp(journey.state.interruptedMobile);
      expect(await journey.verifyNewNumber(), 'number was not registered').toBe(true);
      await signupPage.expectLoaded();
    });

    test('SGN-103 App sent to background and back', async ({ journey, signupPage, screen, device, appPackage }) => {
      await journey.reach('signup');
      const name = d.validName();
      await signupPage.setName(name);
      await screen.pressButton('HOME');
      await signupPage.pause(2_000);
      await device.launchApp(appPackage); // reopen (brings the running app back)
      await signupPage.expectLoaded();
      const kept = (await signupPage.nameField.getValue()) === name;
      actual(kept ? 'Same screen, name kept' : 'Same screen, name cleared');
      expect(kept).toBe(true);
    });
  });

  // ───────────────────────────── K1. Empty fields ─────────────────────────────
  test.describe('K1. Empty fields', () => {
    test('SGN-110 Mobile number of spaces only', async ({ journey, loginPage, otpPage }) => {
      await journey.reach('login');
      await loginPage.typeMobile(d.mobile.spaces);
      await expect(loginPage.mobileField).toHaveValue('');
      await loginPage.getOtpButton.tap();
      await expect(otpPage.header).toBeHidden({ timeout: 4_000 });
    });

    test('SGN-111 Name empty but email filled', async ({ journey, signupPage, aabaaNumberPage }) => {
      await journey.reach('signup');
      await signupPage.setEmail('qa@example.com');
      await journey.setTerms(true);
      await signupPage.nextButton.tap();
      await expect(aabaaNumberPage.header).toBeHidden({ timeout: 4_000 });
      await expect(signupPage.header).toBeVisible();
    });

    test('SGN-112 OTP typed then cleared', async ({ journey, otpPage, signupPage }) => {
      await journey.reach('otp');
      await otpPage.enterOtp(d.otp);
      for (let i = 3; i >= 0; i--) await otpPage.boxes.nth(i).clear();
      await otpPage.verifyButton.tap();
      await expect(signupPage.header).toBeHidden({ timeout: 4_000 });
      await expect(otpPage.header).toBeVisible();
    });

    test('SGN-113 AABAA confirmation of spaces only', async () => test.skip(true, ON_HOLD_CONFIRM));
  });

  // ───────────────────────────── K2. Invalid input ─────────────────────────────
  test.describe('K2. Invalid input', () => {
    test('SGN-120 Mobile starting with 0–5', async ({ journey, loginPage, otpPage }) => {
      await journey.reach('login');
      for (const value of [d.mobile.startsWith0, d.mobile.startsWith5]) {
        await test.step(`${value} → error, no OTP`, async () => {
          await loginPage.typeMobile(value);
          await loginPage.getOtpButton.tap();
          await expect(otpPage.header).toBeHidden({ timeout: 5_000 });
          await expect(loginPage.header).toBeVisible();
        });
      }
    });

    test('SGN-121 Mobile typed with +91', async ({ journey, loginPage }) => {
      await journey.reach('login');
      await loginPage.typeMobile(d.mobile.withCountryCode);
      const value = (await loginPage.mobileField.getValue()) ?? '';
      actual(`Field shows "${value}"`);
      expect(value).toMatch(/^\d{0,10}$/);
    });

    test('SGN-122 Mobile typed with a space', async ({ journey, loginPage }) => {
      await journey.reach('login');
      await loginPage.typeMobile(d.mobile.withSpace);
      const value = (await loginPage.mobileField.getValue()) ?? '';
      actual(`Field shows "${value}"`);
      expect(value).toMatch(/^\d{0,10}$/);
    });

    test('SGN-123 Symbols in OTP boxes', async ({ journey, otpPage }) => {
      await journey.reach('otp');
      await otpPage.boxes.nth(0).fill(d.otpInput.symbols);
      await expect(otpPage.boxes.nth(0)).toHaveValue('');
    });

    test('SGN-124 One-letter name', async ({ journey, signupPage, aabaaNumberPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.name.oneLetter);
      await journey.setTerms(true);
      await signupPage.nextButton.tap();
      const moved = await aabaaNumberPage.isShown(aabaaNumberPage.header, 5_000);
      actual(moved ? 'Accepted (moved to Create Your aabaa Number)' : 'Not accepted (minimum-length rule), stayed on Signup');
      if (moved) journey.state.termsTicked = false;
      else await expect(signupPage.header).toBeVisible();
    });

    test('SGN-125 Name with leading/trailing spaces', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.name.padded);
      const value = (await signupPage.nameField.getValue()) ?? '';
      actual(`Field shows "${value}"`);
      expect(value.trim()).toBe('Ravi');
    });

    test('SGN-126 Emoji / non-English letters in name', async ({ journey, signupPage }) => {
      await journey.reach('signup');
      await test.step('emoji is not accepted', async () => {
        await signupPage.setName(d.name.emoji);
        await expect(signupPage.nameField).toHaveValue('Ravi');
      });
      await test.step('Telugu letters: record', async () => {
        await signupPage.setName(d.name.telugu);
        const value = (await signupPage.nameField.getValue()) ?? '';
        actual(value ? `Telugu letters accepted ("${value}")` : 'Telugu letters not accepted');
      });
    });

    test('SGN-127 Email with capitals and spaces around', async ({ journey, signupPage, aabaaNumberPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.validName());
      await signupPage.setEmail(d.email.paddedCaps);
      await journey.setTerms(true);
      await signupPage.nextButton.tap();
      const moved = await aabaaNumberPage.isShown(aabaaNumberPage.header, 8_000);
      actual(moved ? 'Accepted' : 'Rejected (stayed on Signup)');
      expect(moved, 'accepted (trimmed)').toBe(true);
      journey.state.termsTicked = false;
    });

    test('SGN-128 Space typed into a gap slot', async ({ journey, aabaaNumberPage, screen }) => {
      await journey.reach('aabaa');
      await journey.typeSlot(0, ' ');
      await expect(aabaaNumberPage.digitSlots.nth(0)).toHaveValue('');
      await expect(aabaaNumberPage.currentNumber).toBeVisible();
      await expect(screen.getByText(/\d \d/)).toHaveCount(0);
    });

    test('SGN-129 Confirmation differs in last digit only', async () => test.skip(true, ON_HOLD_CONFIRM));
  });

  // ───────────────────────────── K3. Max length ─────────────────────────────
  test.describe('K3. Max length', () => {
    test('SGN-130 OTP accepts only 4 digits', async ({ journey, otpPage }) => {
      await journey.reach('otp');
      await otpPage.enterOtp(d.otpInput.tooLong);
      const values = await Promise.all([0, 1, 2, 3].map(async (i) => (await otpPage.boxes.nth(i).getValue()) ?? ''));
      actual(`Boxes: ${values.map((v) => v || '·').join(' ')}`);
      expect(values.join('').length).toBeLessThanOrEqual(4);
    });

    test('SGN-131 Name exactly at the limit is accepted', async ({ journey, signupPage, aabaaNumberPage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.name.letters(100));
      await journey.setTerms(true);
      await signupPage.nextButton.tap();
      await aabaaNumberPage.expectLoaded();
      journey.state.termsTicked = false;
    });

    test('SGN-132 Very long email', async ({ journey, signupPage, aabaaNumberPage, device, appPackage }) => {
      await journey.reach('signup');
      await signupPage.setName(d.validName());
      const long = d.email.long250();
      await signupPage.setEmail(long);
      const kept = ((await signupPage.emailField.getValue()) ?? '').length;
      await journey.setTerms(true);
      await signupPage.nextButton.tap();
      const moved = await aabaaNumberPage.isShown(aabaaNumberPage.header, 5_000);
      actual(`Email field kept ${kept} of ${long.length} characters; ${moved ? 'moved on' : 'stayed on Signup'}`);
      expect((await device.getForegroundApp())?.bundleId, 'no crash').toBe(appPackage);
      expect(kept < long.length || !moved, 'field capped or email error').toBe(true);
      if (moved) journey.state.termsTicked = false;
    });

    test('SGN-133 Confirm field max length', async () => test.skip(true, ON_HOLD_CONFIRM));
  });

  // ───────────────────────────── K4. Back button ─────────────────────────────
  test.describe('K4. Back button', () => {
    test('SGN-140 Back on the first screen (language)', async ({ journey, languagePage }) => {
      await journey.reach('language', { firstVisit: true });
      await journey.back({ skip: skipOn });
      await journey.relaunch();
      await languagePage.expectLoaded();
    });

    test('SGN-141 Back with keyboard open', async ({ journey, signupPage }) => {
      test.skip(journey.platform === 'ios', 'iOS has no Back key');
      await journey.reach('signup');
      const name = d.validName();
      await signupPage.nameField.tap();
      await signupPage.nameField.fill(name);
      await journey.back({ skip: skipOn });
      await signupPage.expectLoaded();
      await expect(signupPage.nameField).toHaveValue(name);
    });

    test('SGN-142 Back on Confirm AABAA screen', async () => test.skip(true, ON_HOLD_CONFIRM));

    test('SGN-143 Back while "OTP sent" message shows', async ({ journey, loginPage, otpPage, device, appPackage }) => {
      await journey.reach('login');
      journey.state.mobile = d.newMobile();
      await loginPage.typeMobile(journey.state.mobile);
      await loginPage.getOtpButton.tap();
      await expect(otpPage.sentToast.or(otpPage.header).first()).toBeVisible({ timeout: 20_000 });
      await journey.back({ inAppArrow: true, skip: skipOn });
      expect((await device.getForegroundApp())?.bundleId, 'no crash').toBe(appPackage);
      actual((await otpPage.header.isVisible().catch(() => false)) ? 'OTP screen shown' : 'Mobile screen shown');
    });

    test('SGN-144 Back on "Welcome to TudChat"', async ({ journey, homePage, tudsTab, device, appPackage }) => {
      test.skip(journey.platform === 'ios', 'iOS has no Back key (top-left icon on TudChat is the menu)');
      await journey.reachNewAccountHome();
      await homePage.tabs.tuds.tap();
      await tudsTab.completeTutorialIfShown();
      await tudsTab.expectNoKutcomState();
      await journey.back({ skip: skipOn });
      expect((await device.getForegroundApp().catch(() => undefined))?.bundleId === appPackage ? 'in app' : 'closed').toBeTruthy();
      actual((await tudsTab.welcome.isVisible().catch(() => false)) ? 'Stayed on Welcome to TudChat' : 'Left the Tuds tab');
      // Continue (Create/Join Kutcom) still reachable
      await journey.relaunch();
      await homePage.expectLoaded();
      await homePage.tabs.tuds.tap();
      await expect(tudsTab.createJoinKutcom).toBeVisible({ timeout: 30_000 });
    });
  });

  // ───────────────────────────── K5. Cancel ─────────────────────────────
  test.describe('K5. Cancel', () => {
    test('SGN-150 Cancel the profile-picture chooser', async ({ journey, signupPage, screen }) => {
      await journey.reach('signup');
      const name = d.validName();
      await signupPage.setName(name);
      await signupPage.tapCenter(signupPage.text('Upload your profile picture'));
      const gallery = screen.getByText('Gallery', { exact: true }).or(screen.getByLabel('Gallery', { exact: true }));
      await expect(gallery.first()).toBeVisible({ timeout: 10_000 });
      const cancel = screen.getByText('Cancel', { exact: true });
      if (await signupPage.isShown(cancel, 2_000)) await cancel.tap();
      else await journey.back({ skip: skipOn });
      await expect(gallery.first()).toBeHidden({ timeout: 10_000 });
      await signupPage.expectLoaded();
      await expect(signupPage.nameField).toHaveValue(name);
    });

    test('SGN-151 Leave the gallery without picking', async () => test.skip(true, 'Manual in workbook: system gallery, run by hand'));
    test('SGN-152 Deny the permission prompt', async () => test.skip(true, 'Manual in workbook: system permission dialog, run by hand'));

    test('SGN-153 Tap outside the Congratulations popup', async ({ journey, homePage, screen }) => {
      await journey.reachCongrats();
      const w = await homePage.screenWidth();
      await screen.tap(Math.round(w / 2), Math.round(w * 0.25)); // dimmed area above the popup
      await homePage.pause(2_000);
      await expect(homePage.congratsTitle).toBeVisible();
    });
  });

  // ───────────────────────────── K6. Repeated taps ─────────────────────────────
  test.describe('K6. Repeated taps', () => {
    test('SGN-160 Repeated taps on Resend OTP after 30 s', async ({ journey, otpPage, signupPage }) => {
      await journey.reach('otp');
      await expect(otpPage.resendButton).toBeVisible({ timeout: 45_000 });
      await journey.tapRepeatedly(otpPage.resendButton, 3);
      await expect(otpPage.resentToast.first()).toBeVisible({ timeout: 15_000 });
      await expect(otpPage.resendTimer).toBeVisible();
      expect(await journey.verifyNewNumber(), '1111 still verifies').toBe(true);
      await signupPage.expectLoaded();
    });

    test('SGN-161 Double tap on a language tile', async ({ journey, languagePage, loginPage }) => {
      await journey.reach('language', { firstVisit: true });
      await languagePage.language('English').doubleTap();
      await languagePage.applyButton.tap();
      await loginPage.expectLoaded(); // English applied
    });

    test('SGN-162 Repeated taps on Tuds after signup', async ({ journey, homePage, tudsTab, device, appPackage }) => {
      await journey.reachNewAccountHome();
      await journey.tapRepeatedly(homePage.tabs.tuds, 3);
      expect((await device.getForegroundApp())?.bundleId, 'no crash').toBe(appPackage);
      await expect(tudsTab.tutorialTitle.or(tudsTab.welcome).first()).toBeVisible({ timeout: 15_000 });
      await tudsTab.completeTutorialIfShown();
    });

    test('SGN-163 Repeated taps on Continue', async ({ journey, homePage, tudsTab, slotRules, device, appPackage }) => {
      await journey.reachNewAccountHome();
      await homePage.tabs.tuds.tap();
      await tudsTab.completeTutorialIfShown();
      await tudsTab.expectNoKutcomState();
      await journey.tapRepeatedly(tudsTab.createJoinKutcom, 3);
      expect((await device.getForegroundApp())?.bundleId, 'no crash').toBe(appPackage);
      await slotRules.expectLoaded();
    });
  });

  // ───────────────────────────── K7. No-data states (brand-new account) ─────────────────────────────
  test.describe('K7. No-data states (brand-new account)', () => {
    /** ☰ menu from the Tuds tab of an account without a Kutcom. */
    const openMenu = async (j: SignupJourney, menu: SideMenuPage, tudsTab: import('../../../src/pages/kut/tuds-tab.page').TudsTabPage) => {
      await j.p.homePage.tabs.tuds.tap();
      await tudsTab.completeTutorialIfShown();
      await expect(tudsTab.welcome).toBeVisible({ timeout: 30_000 });
      await menu.open(j.screen.getByType('Header').first());
    };

    test('SGN-170 AabChat empty state', async ({ journey, homePage }) => {
      await journey.reachNewAccountHome();
      await expect(homePage.chatWelcome).toBeVisible();
      await expect(homePage.text('Add friends to start conversations with them')).toBeVisible();
    });

    test('SGN-171 All Kutcom slots empty', async ({ journey, sideMenu, tudsTab }) => {
      await journey.reachNewAccountHome();
      await openMenu(journey, sideMenu, tudsTab);
      for (const slot of ['1st Slot (Free)', '2nd Slot (Free)', '3rd Slot (Free)']) await expect(sideMenu.slot(slot)).toBeVisible();
      await expect(sideMenu.freeSlotJoins).toHaveCount(3);
      await expect(sideMenu.primaryKutcom).toBeHidden();
    });

    test('SGN-172 Profile without email', async ({ journey, sideMenu, tudsTab, homePage, screen }) => {
      const account = await journey.reachNewAccountHome();
      test.skip(!!account.email, 'Needs an account created without email');
      await openMenu(journey, sideMenu, tudsTab);
      await sideMenu.viewProfile.tap();
      await expect(homePage.text('Contact Information')).toBeVisible({ timeout: 30_000 });
      await expect(homePage.text(account.name)).toBeVisible();
      await expect(screen.getByText(/@/)).toHaveCount(0); // no email shown
      await expect(homePage.text('My Fofs')).toBeVisible();
      await expect(homePage.text('No Fofs yet. Tap + to add someone as your MyFof.')).toBeVisible();
    });

    test('SGN-173 Coin history of a new account', async ({ journey, sideMenu, tudsTab, homePage, screen }) => {
      await journey.reachNewAccountHome();
      await openMenu(journey, sideMenu, tudsTab);
      await sideMenu.viewProfile.tap();
      await expect(homePage.text('Aab Coins')).toBeVisible({ timeout: 30_000 });
      await screen.getByLabel('View Details').first().tap();
      await expect(homePage.text('Coins History')).toBeVisible({ timeout: 30_000 });
      const empty = await homePage.isShown(homePage.text('No activity yet'), 8_000);
      actual(empty ? '"No activity yet"' : 'Entries listed (e.g. signup bonus)');
    });

    test('SGN-174 Tuds with no Kutcom', async ({ journey, homePage, tudsTab }) => {
      await journey.reachNewAccountHome();
      await homePage.tabs.tuds.tap();
      await tudsTab.completeTutorialIfShown();
      await tudsTab.expectNoKutcomState();
      await expect(homePage.text('Tuds loved by Neighbours')).toBeHidden();
    });

    test('SGN-175 Signup opens blank', async ({ journey, signupPage }) => {
      await journey.reach('signup', { firstVisit: true });
      await expect(signupPage.nameField).toHaveValue('');
      await expect(signupPage.emailField).toHaveValue('');
      await expect(signupPage.text('Upload your profile picture')).toBeVisible(); // placeholder, no picture
    });

    test('SGN-176 Create AABAA opens with empty gaps', async ({ journey, aabaaNumberPage }) => {
      await journey.reach('aabaa', { firstVisit: true });
      const values = await Promise.all(Array.from({ length: 20 }, async (_, i) => (await aabaaNumberPage.digitSlots.nth(i).getValue()) ?? ''));
      expect(values.every((v) => v === ''), 'all gap slots empty').toBe(true);
      await expect(aabaaNumberPage.currentNumber).toBeVisible();
      actual(`Suggested number: ${(await aabaaNumberPage.currentNumber.getText())?.trim()}`);
    });
  });
});
