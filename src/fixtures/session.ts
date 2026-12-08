import fs from 'node:fs';
import path from 'node:path';

/**
 * Remembers which account is logged in on the device between tests (and between runs),
 * so tests reuse the session instead of logging in every time.
 * Stored in .auth/session.json (gitignored). Only phone numbers are stored, never OTPs.
 */
const FILE = path.resolve(__dirname, '../../.auth/session.json');

type Session = { phone: string | null; lang: string; at: string };

export function readSession(): Session {
  try {
    return { lang: 'en', ...JSON.parse(fs.readFileSync(FILE, 'utf8')) } as Session;
  } catch {
    return { phone: null, lang: 'en', at: '' };
  }
}

/** Record who is logged in now (`null` after clearing app data / logout). */
export function writeSession(phone: string | null, lang = 'en') {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ phone, lang, at: new Date().toISOString() }, null, 2));
}
