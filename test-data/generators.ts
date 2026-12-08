/**
 * Random test data. The dev backend has mock OTP on (any number gets the fixed OTP),
 * so a fresh random number is always a brand-new user.
 */

/** Valid Indian mobile: 10 digits, starts with 6-9, not all the same digit. */
export function randomMobile(): string {
  let n: string;
  do {
    n = '9' + Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('');
  } while (new Set(n).size === 1);
  return n;
}

const FIRST = ['Aarav', 'Diya', 'Kabir', 'Meera', 'Rohan', 'Saanvi', 'Arjun', 'Isha', 'Vihaan', 'Anaya'];
const LAST = ['Sharma', 'Reddy', 'Iyer', 'Patel', 'Nair', 'Rao', 'Gupta', 'Das'];
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** e.g. "QA Meera Reddy". The "QA" prefix makes test users easy to find and clean up. */
export function randomName(): string {
  return `QA ${pick(FIRST)} ${pick(LAST)}`;
}
