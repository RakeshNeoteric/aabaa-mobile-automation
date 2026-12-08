import fs from 'node:fs';
import path from 'node:path';

/**
 * Translation lookup from the KUT app's own .arb files (read-only), so a test can find
 * "the Get OTP button" in any language without per-language scripts:
 *
 *   screen.getByText(t('getOtp', 'te'), { exact: true })
 *
 * Set KUT_ARB_DIR to point at another checkout. Missing keys fall back to English, as the app does
 * (and are reported by missingKeys()).
 */
export const LANGUAGES = ['en', 'hi', 'te', 'ta', 'kn', 'ml', 'bn'] as const;
export type Lang = (typeof LANGUAGES)[number];

/** Name shown on the language selection screen for each language. */
export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: 'English', hi: 'हिंदी', te: 'తెలుగు', ta: 'தமிழ்', kn: 'ಕನ್ನಡ', ml: 'മലയാളം', bn: 'বাংলা',
};

const ARB_DIR = process.env.KUT_ARB_DIR
  ?? path.resolve(process.env.HOME ?? '', 'Neoteric/aabaa/aabaa-entrytud-ui/lib/l10n');

const cache = new Map<Lang, Record<string, string>>();

export function strings(lang: Lang): Record<string, string> {
  let s = cache.get(lang);
  if (!s) {
    const file = path.join(ARB_DIR, `app_${lang}.arb`);
    if (!fs.existsSync(file)) throw new Error(`Translation file not found: ${file} (set KUT_ARB_DIR)`);
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
    s = Object.fromEntries(Object.entries(raw).filter(([k, v]) => !k.startsWith('@') && typeof v === 'string')) as Record<string, string>;
    cache.set(lang, s);
  }
  return s;
}

/** Text of `key` in `lang`, with {placeholders} filled from `args`. Falls back to English like the app. */
export function t(key: string, lang: Lang = 'en', args: Record<string, string | number> = {}): string {
  const value = strings(lang)[key] ?? strings('en')[key];
  if (value === undefined) throw new Error(`Unknown translation key "${key}"`);
  return value.replace(/\{(\w+)\}/g, (m, name) => (name in args ? String(args[name]) : m));
}

/** Keys present in English but missing in `lang` (they show in English in the app). */
export function missingKeys(lang: Lang): string[] {
  const local = strings(lang);
  return Object.keys(strings('en')).filter((k) => !(k in local));
}

/** Keys whose translation is identical to the English text (likely untranslated). */
export function untranslatedKeys(lang: Lang): string[] {
  if (lang === 'en') return [];
  const en = strings('en');
  const local = strings(lang);
  return Object.keys(local).filter((k) => local[k] === en[k] && /[A-Za-z]{4,}/.test(en[k]));
}
