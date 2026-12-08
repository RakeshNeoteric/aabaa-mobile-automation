/**
 * Test data for "Flow 1: New User Signup Journey" (docs/01-new-user-signup.xlsx, Summary sheet):
 * OTP static 1111 in the dev build, wrong OTP 0000, registered number = TEST_USER_PHONE (.env),
 * new numbers from the 801700xxxx series.
 */
const FIRST = ['Ravi', 'Meera', 'Arjun', 'Diya', 'Kabir', 'Isha', 'Rohan', 'Anaya'];
const LAST = ['Kumar', 'Reddy', 'Sharma', 'Nair', 'Rao', 'Patel'];
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export const signupData = {
  otp: process.env.TEST_USER_OTP || '1111',
  wrongOtp: '0000',
  /** New number from the 801700xxxx series. */
  newMobile: () => `801700${String(Math.floor(Math.random() * 10_000)).padStart(4, '0')}`,
  /** Letters-only name with the QA prefix (easy to find test users). */
  validName: () => `QA ${pick(FIRST)} ${pick(LAST)}`,
  validEmail: 'qa.user@example.com',
  invalidEmails: ['abc', 'abc@', '@x.com', 'a b@x.com'],
  mobile: {
    nineDigits: '801700123',
    fifteenDigits: '801700123456789',
    lettersSymbols: 'abc!@#',
    spaces: '     ',
    startsWith0: '0123456789',
    startsWith5: '5123456789',
    withCountryCode: '+918017001234',
    withSpace: '80170 01234',
  },
  name: {
    spaces: '   ',
    withDigits: { typed: 'Ravi123', kept: 'Ravi' },
    withSymbols: { typed: 'Ravi@#!', kept: 'Ravi' },
    mixedCase: 'RaVi KuMar',
    oneLetter: 'A',
    padded: '  Ravi',
    emoji: 'Ravi😀',
    telugu: 'రవి',
    letters: (n: number) => 'abcdefghijklmnopqrstuvwxyz'.repeat(Math.ceil(n / 26)).slice(0, n),
  },
  email: {
    paddedCaps: '  QA.User@Example.COM',
    long250: () => `${'a'.repeat(238)}@example.com`,
  },
  otpInput: { letters: 'ab', symbols: '#*-.', partial: '111', tooLong: '11112' },
} as const;
