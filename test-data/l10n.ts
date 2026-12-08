import type { Lang } from '../src/l10n';

/** Per-language input samples for TC-L.07 (typed into a free-text field and read back). */
export const nativeTextSample: Record<Lang, string> = {
  en: 'Lotus Villa 12',
  hi: 'हिंदी घर १२',
  te: 'తెలుగు ఇల్లు 12',
  ta: 'தமிழ் வீடு 12',
  kn: 'ಕನ್ನಡ ಮನೆ 12',
  ml: 'മലയാളം വീട് 12',
  bn: 'বাংলা বাড়ি ১২',
};

/**
 * Visible texts that are allowed to match English in every language: brand names, user data,
 * numbers. Anything else that equals an English UI string on a translated screen is reported.
 */
export const allowedEnglish = [
  /^aabaa$/i, /^AabChat$/, /^TudChat$/, /^Tuds?$/, /^MySpace$/, /^Modules$/, /^ComTuds$/, /^ViewTuds$/,
  /^QA /, /^\d[\d\s.,:]*$/, /^[^A-Za-z]*$/, /^OK$/, /^OTP$/,
];
