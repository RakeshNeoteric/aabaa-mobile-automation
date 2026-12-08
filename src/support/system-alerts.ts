/**
 * iOS system permission prompts. Notifications can't be pre-granted with simctl, and the app asks
 * when Home first loads (after login/signup), so the flows answer the prompt where Home appears.
 * No-op on Android (permissions are pre-granted with adb).
 */
import type { Screen } from 'mobilewright';

let platform: 'android' | 'ios' = 'android';

/** Set once per test by an auto fixture (src/fixtures/index.ts). */
export function setCurrentPlatform(p: 'android' | 'ios') {
  platform = p;
}

/** Tap "Allow" on the "… Would Like to Send You Notifications" prompt if it shows within `timeout`. */
export async function allowNotificationsIfAsked(screen: Screen, timeout = 6_000) {
  if (platform !== 'ios') return;
  const allow = screen.getByText('Allow', { exact: true });
  try {
    await allow.waitFor({ timeout });
    await allow.tap();
    await allow.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
  } catch {
    // no prompt
  }
}
