/**
 * State + navigation for the "Flow 1: New User Signup Journey" suite (docs/01-new-user-signup.xlsx).
 *
 * Session rule: never start over when the app can simply continue.
 * - `reach(X)` reuses the screen when the app is already on X (inputs cleared), or walks FORWARD
 *   from an earlier screen (language → mobile → OTP → Signup → Create AABAA). App data is cleared
 *   only when there is no way forward (first launch, a later screen with no Back, logged in).
 * - Accounts created by the suite are reused: if the app is elsewhere, it is relaunched, which
 *   keeps the login, instead of signing up again.
 * - State (number in use, T&C tick, account) is saved to .auth/signup-journey-<platform>.json, so
 *   it survives a failed case (Playwright restarts the worker after a failure).
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@mobilewright/test';
import type { Device, Locator, Screen } from 'mobilewright';
import type { LanguagePage } from '../pages/kut/language.page';
import type { LoginPage } from '../pages/kut/login.page';
import type { OtpPage } from '../pages/kut/otp.page';
import type { SignupPage } from '../pages/kut/signup.page';
import type { AabaaNumberPage } from '../pages/kut/aabaa-number.page';
import type { HomePage } from '../pages/kut/home.page';
import { resetApp, type Platform } from '../support/device';
import { allowNotificationsIfAsked } from '../support/system-alerts';
import { writeSession } from '../fixtures/session';
import { signupData } from '../../test-data/signup';

export type SignupScreen = 'language' | 'login' | 'otp' | 'signup' | 'aabaa' | 'congrats' | 'home' | 'other';
type FlowScreen = 'language' | 'login' | 'otp' | 'signup' | 'aabaa';
const ORDER: FlowScreen[] = ['language', 'login', 'otp', 'signup', 'aabaa'];

export type JourneyPages = {
  languagePage: LanguagePage;
  loginPage: LoginPage;
  otpPage: OtpPage;
  signupPage: SignupPage;
  aabaaNumberPage: AabaaNumberPage;
  homePage: HomePage;
};

export type JourneyAccount = { mobile: string; name: string; aabaaNumber: string; email?: string };

export type JourneyState = {
  /** Mobile number on the current OTP / Signup / Create-AABAA screens. */
  mobile: string;
  /** Name submitted on the last Signup screen. */
  name: string;
  /** Whether the T&C box is ticked on the open Signup screen (the box has no accessibility state). */
  termsTicked: boolean;
  /** Gap slots typed on the open Create-AABAA screen, so the next case can clear them. */
  typedSlots: number[];
  /** Account created by this suite and logged in on the device. */
  account: JourneyAccount | null;
  /** Mobile used by SGN-100 (for SGN-102). */
  interruptedMobile: string;
};

const EMPTY: JourneyState = { mobile: '', name: '', termsTicked: false, typedSlots: [], account: null, interruptedMobile: '' };

/** Text that identifies each screen (English UI). */
const MARKERS: [SignupScreen, string][] = [
  ['congrats', 'Congratulations !!!'],
  ['language', 'Select Language'],
  ['login', 'Enter Your Mobile Number to Login / Signup'],
  ['otp', 'Please Enter OTP'],
  ['signup', "Let's get you started with Aabaa"],
  ['aabaa', 'Create Your aabaa Number'],
];

export class SignupJourney {
  readonly state: JourneyState;
  private readonly file: string;

  constructor(
    readonly p: JourneyPages,
    readonly screen: Screen,
    readonly device: Device,
    readonly appId: string,
    readonly platform: Platform,
  ) {
    this.file = path.resolve(__dirname, `../../.auth/signup-journey-${platform}.json`);
    let saved: Partial<JourneyState> = {};
    try {
      saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch {
      // first run
    }
    // Every assignment (journey.state.x = …) is written to disk straight away.
    this.state = new Proxy({ ...EMPTY, ...saved }, {
      set: (target, key, value) => {
        (target as Record<string | symbol, unknown>)[key] = value;
        fs.mkdirSync(path.dirname(this.file), { recursive: true });
        fs.writeFileSync(this.file, JSON.stringify(target, null, 2));
        return true;
      },
    });
  }

  /** Note in the report how the case started (reused / continued / cleared). */
  private note(start: string) {
    try {
      test.info().annotations.push({ type: 'Start', description: start });
    } catch {
      // outside a test
    }
  }

  // ---------- where are we ----------

  private async texts(): Promise<Set<string>> {
    type N = { text?: string; label?: string; children?: N[] };
    const out = new Set<string>();
    const walk = (n: N) => {
      if (n.text) out.add(n.text.trim());
      if (n.label) out.add(n.label.trim());
      n.children?.forEach(walk);
    };
    try {
      ((await this.screen.viewTree()) as N[]).forEach(walk);
    } catch {
      // app not running / tree unavailable
    }
    return out;
  }

  async current(): Promise<SignupScreen> {
    const t = await this.texts();
    for (const [screen, marker] of MARKERS) if (t.has(marker)) return screen;
    if (t.has('AabChat') && t.has('Tuds') && t.has('Modules')) return 'home';
    return 'other';
  }

  // ---------- basic moves ----------

  /** Clear app data and launch: same state as a new install (logs out). Only when unavoidable. */
  async fresh() {
    await resetApp(this.platform, this.device, this.appId);
    await this.device.launchApp(this.appId);
    writeSession(null);
    Object.assign(this.state, EMPTY, { interruptedMobile: this.state.interruptedMobile });
    this.state.account = null; // triggers a save
    await this.p.languagePage.expectLoaded();
  }

  /** Kill and reopen the app. Keeps the login (session) and app data. */
  async relaunch() {
    await this.device.terminateApp(this.appId).catch(() => {});
    await this.device.launchApp(this.appId);
  }

  /**
   * Back. Android: system Back key. iOS has no Back key: the app's top-left back arrow is used
   * when the screen has one (`inAppArrow`), otherwise the case can't run on iOS and is skipped.
   */
  async back(opts: { inAppArrow?: boolean; skip: (reason: string) => void }) {
    if (this.platform === 'android') return this.screen.goBack();
    if (!opts.inAppArrow) return opts.skip('iOS has no Back key and this screen has no back arrow');
    await this.p.loginPage.tapInAppBack();
  }

  /** Back for internal navigation (screens that have an in-app arrow on iOS). */
  private async backInternal() {
    if (this.platform === 'android') await this.screen.goBack();
    else await this.p.loginPage.tapInAppBack();
  }

  /** Tap the same spot `times` times quickly (the element may vanish after the first tap). */
  async tapRepeatedly(locator: Locator, times = 3) {
    const b = await locator.boundingBox();
    const x = Math.round(b.x + b.width / 2);
    const y = Math.round(b.y + b.height / 2);
    for (let i = 0; i < times; i++) await this.screen.tap(x, y).catch(() => {});
  }

  // ---------- reach a screen of the signup flow ----------

  /**
   * Make the app show `target` with empty inputs, continuing the current session where possible.
   * `firstVisit`: the case needs a newly opened screen (e.g. fresh OTP countdown, blank Signup).
   * Returns how it started: 'reused' | 'continued' | 'cleared'.
   */
  async reach(target: FlowScreen, opts: { firstVisit?: boolean } = {}): Promise<'reused' | 'continued' | 'cleared'> {
    let cur = await this.current();
    const needsNumber = ORDER.indexOf(target) >= ORDER.indexOf('otp');

    // 1. Same screen: reuse it.
    if (!opts.firstVisit && cur === target && (!needsNumber || this.state.mobile)) {
      await this.clearInputs(target);
      this.note(`Reused the ${target} screen from the previous case`);
      return 'reused';
    }

    // 2. One step back is possible from OTP (to the mobile screen) and from the mobile screen
    //    (to the language screen): use it instead of clearing the app.
    if ((cur === 'otp' && ORDER.indexOf(target) <= ORDER.indexOf('otp')) || (cur === 'login' && target === 'language')) {
      await this.backInternal().catch(() => {});
      cur = await this.waitForFlowScreen();
    }

    // 3. Walk forward from an earlier screen, or clear the app when there is no way forward.
    let ci = ORDER.indexOf(cur as FlowScreen);
    const ti = ORDER.indexOf(target);
    let how: 'continued' | 'cleared' = 'continued';
    if (ci === -1 || ci > ti || (ci >= 2 && !this.state.mobile)) {
      await this.fresh();
      ci = 0;
      how = 'cleared';
    }
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (await this.walk(ci, ti)) {
        this.note(how === 'cleared' ? `Cleared app data, walked to ${target}` : `Continued from ${cur} to ${target}`);
        return how;
      }
      await this.fresh(); // the new number was already registered: start again with another one
      ci = 0;
      how = 'cleared';
    }
    throw new Error('Could not get an unregistered 801700xxxx number in 3 tries');
  }

  /** Walk forward screen by screen. False if the OTP led Home (number already registered). */
  private async walk(from: number, to: number): Promise<boolean> {
    for (let i = from; i < to; i++) {
      const step = ORDER[i];
      if (step === 'language') {
        await this.p.languagePage.choose('English');
        await this.p.loginPage.expectLoaded();
      } else if (step === 'login') {
        await this.p.loginPage.mobileField.clear();
        await this.requestOtp(signupData.newMobile());
      } else if (step === 'otp') {
        await this.clearInputs('otp');
        if (!(await this.verifyNewNumber())) return false;
      } else if (step === 'signup') {
        await this.clearInputs('signup');
        await this.submitValidSignup();
      }
    }
    if (ORDER[to] !== 'language') await this.clearInputs(ORDER[to]);
    return true;
  }

  private async waitForFlowScreen(): Promise<SignupScreen> {
    for (let i = 0; i < 10; i++) {
      const s = await this.current();
      if (s !== 'other') return s;
      await new Promise((r) => setTimeout(r, 1_000));
    }
    return 'other';
  }

  /** Mobile screen → type number → Get OTP → OTP screen. */
  async requestOtp(mobile: string) {
    this.state.mobile = mobile;
    await this.p.loginPage.typeMobile(mobile);
    await this.p.loginPage.getOtpButton.tap();
    await this.p.otpPage.expectLoaded();
  }

  /** OTP 1111 → Verify. True if Signup opened (new number), false if it went Home (registered). */
  async verifyNewNumber(): Promise<boolean> {
    await this.p.otpPage.verify(signupData.otp);
    const signup = this.p.signupPage.header;
    const home = this.p.homePage.tabs.tuds;
    await expect(signup.or(home).first()).toBeVisible({ timeout: 30_000 });
    if (await home.isVisible().catch(() => false)) return false;
    await this.p.signupPage.waitUntilInteractive();
    this.state.termsTicked = false;
    return true;
  }

  /** Valid name (+ optional email), tick T&C, Next → Create Your aabaa Number. */
  async submitValidSignup(name: string = signupData.validName(), email?: string) {
    const s = this.p.signupPage;
    await s.setName(name);
    if (email) await s.setEmail(email);
    await this.setTerms(true);
    await s.nextButton.tap();
    await this.p.aabaaNumberPage.expectLoaded();
    this.state.name = name;
    this.state.termsTicked = false;
    this.state.typedSlots = [];
    return name;
  }

  /** Tick / untick the T&C box (state tracked here). */
  async setTerms(ticked: boolean) {
    if (this.state.termsTicked !== ticked) await this.toggleTerms();
  }

  async toggleTerms() {
    await this.p.signupPage.acceptTerms();
    this.state.termsTicked = !this.state.termsTicked;
  }

  /** Clear what earlier cases typed on the reused screen. */
  async clearInputs(screen: SignupScreen) {
    if (screen === 'login') await this.p.loginPage.mobileField.clear();
    if (screen === 'otp') for (let i = 0; i < 4; i++) await this.p.otpPage.boxes.nth(i).clear();
    if (screen === 'signup') {
      await this.p.signupPage.setName('');
      await this.p.signupPage.setEmail('');
      await this.setTerms(false);
    }
    if (screen === 'aabaa') {
      for (const i of this.state.typedSlots) await this.p.aabaaNumberPage.digitSlots.nth(i).clear();
      this.state.typedSlots = [];
    }
  }

  /** Type into one gap slot of the Create-AABAA screen (20 slots, 2 after each mobile digit). */
  async typeSlot(index: number, value: string) {
    await this.p.aabaaNumberPage.digitSlots.nth(index).fill(value);
    this.state.typedSlots = [...new Set([...this.state.typedSlots, index])];
  }

  /** The 10 fixed mobile digits shown on the Create-AABAA screen, in reading order. */
  async fixedDigits(): Promise<string> {
    type N = { type?: string; text?: string; bounds: { x: number; y: number }; children?: N[] };
    const digits: N[] = [];
    const walk = (n: N) => {
      if (n.type === 'Text' && /^\d$/.test((n.text ?? '').trim())) digits.push(n);
      n.children?.forEach(walk);
    };
    ((await this.screen.viewTree()) as N[]).forEach(walk);
    digits.sort((a, b) => (Math.abs(a.bounds.y - b.bounds.y) < 10 ? a.bounds.x - b.bounds.x : a.bounds.y - b.bounds.y));
    return digits.map((d) => d.text!.trim()).join('');
  }

  // ---------- accounts (cases marked "Creates Account = Yes") ----------

  /** Remember an account created on screen (Congratulations shown). */
  rememberAccount(account: JourneyAccount) {
    this.state.account = account;
    writeSession(account.mobile);
  }

  /** Finish a real signup up to the Congratulations popup (needs a logged-out app). */
  async createAccountToCongrats(opts: { email?: string; name?: string } = {}): Promise<JourneyAccount> {
    await this.reach('signup', { firstVisit: true });
    const name = await this.submitValidSignup(opts.name ?? signupData.validName(), opts.email);
    const aabaaNumber = await this.p.aabaaNumberPage.autoGenerateAndConfirm();
    await expect(this.p.homePage.congratsTitle).toBeVisible({ timeout: 30_000 });
    await allowNotificationsIfAsked(this.screen, 4_000); // iOS prompt would sit on top of the popup
    const account = { mobile: this.state.mobile, name, aabaaNumber, email: opts.email };
    this.rememberAccount(account);
    return account;
  }

  /** The Congratulations popup of a just-created account (reused while it is still open). */
  async reachCongrats(): Promise<JourneyAccount> {
    if (this.state.account && (await this.current()) === 'congrats') {
      this.note('Reused the Congratulations popup');
      return this.state.account;
    }
    this.note('Created a new account to show the Congratulations popup');
    return this.createAccountToCongrats();
  }

  /**
   * The suite's new account on AabChat. Reuses the logged-in account (relaunching the app if it
   * is on another screen, which keeps the session); signs up only when no account is logged in.
   */
  async reachNewAccountHome(): Promise<JourneyAccount> {
    let now = await this.current();
    if (this.state.account && now === 'congrats') {
      await this.p.homePage.dismissCongrats();
      now = 'home';
    }
    if (this.state.account && now !== 'home') {
      await this.relaunch(); // same session, back to the start tab
      now = (await this.p.homePage.isShown(this.p.homePage.tabs.tuds, 60_000)) ? 'home' : await this.current();
    }
    if (this.state.account && now === 'home') {
      await allowNotificationsIfAsked(this.screen, 2_000);
      await this.p.homePage.tabs.aabChat.tap();
      this.note(`Reused the logged-in account ${this.state.account.mobile}`);
      return this.state.account;
    }
    this.note('No suite account logged in: signed up a new one');
    await this.createAccountToCongrats();
    await this.p.homePage.dismissCongrats();
    await this.p.homePage.expectLoaded();
    return this.state.account!;
  }
}
