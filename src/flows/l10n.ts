import { allowNotificationsIfAsked } from '../support/system-alerts';
import { expect } from '@mobilewright/test';
import type { Locator, Screen } from 'mobilewright';
import { LANGUAGE_NAMES, t, type Lang } from '../l10n';

/** Locators by translation key, in the language under test. */
export class L10nScreen {
  constructor(readonly screen: Screen, readonly lang: Lang) {}

  /** Exact text of `key` in the current language. */
  key(key: string, args?: Record<string, string | number>): Locator {
    return this.screen.getByText(t(key, this.lang, args), { exact: true });
  }

  /** Text of `key` in the current language OR English (for screens shown before the switch applies). */
  keyOrEnglish(key: string): Locator {
    const local = t(key, this.lang);
    const en = t(key, 'en');
    const l = this.screen.getByText(local, { exact: true });
    return local === en ? l : l.or(this.screen.getByText(en, { exact: true }));
  }

  /** Home's bottom tabs in the current language. */
  tabs() {
    return ['aabChatTabLabel', 'tudsTabLabel', 'mySpaceTabLabel', 'modulesTabLabel'].map((k) => this.key(k));
  }

  async isShown(locator: Locator, timeout: number) {
    try { await locator.first().waitFor({ timeout }); return true; } catch { return false; }
  }

  /** Close the "Know Your Aabaa" tutorial if it is open (shown up to 3 times per account). */
  async dismissTutorialIfShown() {
    if (!(await this.isShown(this.key('tutorialIntroTitle'), 6_000))) return;
    for (let i = 0; i < 5 && !(await this.isShown(this.key('tutorialGotIt'), 1_500)); i++) {
      await this.key('next').first().tap();
    }
    await this.key('tutorialGotIt').tap();
    await expect(this.key('tutorialGotIt')).toBeHidden();
  }

  /** All visible texts on screen (for English-leftover and overflow checks). */
  async visibleTexts(): Promise<{ text: string; x: number; width: number }[]> {
    const out: { text: string; x: number; width: number }[] = [];
    type N = { text?: string; bounds?: { x: number; width: number }; children?: N[] };
    const walk = (n: N) => {
      if (n.text && n.text.trim() && n.bounds) out.push({ text: n.text.trim(), x: n.bounds.x, width: n.bounds.width });
      n.children?.forEach(walk);
    };
    (await this.screen.viewTree() as N[]).forEach(walk);
    return out;
  }

  async screenWidth(): Promise<number> {
    type N = { bounds: { x: number; width: number } };
    return Math.max(...(await this.screen.viewTree() as N[]).map((n) => n.bounds.x + n.bounds.width));
  }
}

/**
 * First launch → pick `lang` → login screen → OTP → Home, with every step's text checked in `lang`.
 * Expects a cleared app. Returns nothing; the caller records the session.
 */
export async function loginInLanguage(l: L10nScreen, phone: string, otp: string, checks?: { wrongOtp?: boolean; otpSentToast?: boolean }) {
  const { screen, lang } = l;
  await expect(l.keyOrEnglish('selectAppLanguage')).toBeVisible({ timeout: 90_000 });
  await screen.getByText(LANGUAGE_NAMES[lang], { exact: true }).tap();
  await l.keyOrEnglish('applyLanguage').first().tap();

  await expect(l.key('enterMobileNumberToLoginSignup')).toBeVisible({ timeout: 30_000 });
  await expect(l.key('getOtp')).toBeVisible();
  await screen.getByType('TextField').first().fill(phone, { mask: true });
  await l.key('getOtp').tap();

  if (checks?.otpSentToast) await expect(l.key('otpSentSuccessfully')).toBeVisible({ timeout: 15_000 });
  await expect(l.key('pleaseEnterOtp')).toBeVisible({ timeout: 30_000 });
  await expect(l.key('verifyOtp')).toBeVisible();
  const boxes = screen.getByType('TextField');
  if (checks?.wrongOtp) {
    await boxes.nth(0).fill('0000');
    await l.key('verifyOtp').tap();
    await expect(l.key('pleaseEnterValidOtp')).toBeVisible({ timeout: 15_000 });
    for (let i = 3; i >= 0; i--) await boxes.nth(i).clear().catch(() => {});
  }
  await boxes.nth(0).fill(otp, { mask: true });
  await l.key('verifyOtp').tap();
  await expect(l.tabs()[0]).toBeVisible({ timeout: 60_000 });
  await allowNotificationsIfAsked(l.screen); // iOS asks when Home first loads
  for (const tab of l.tabs()) await expect(tab).toBeVisible({ timeout: 60_000 });
}
