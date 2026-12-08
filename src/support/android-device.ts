/**
 * Android emulator preparation through adb, so tests never meet system dialogs.
 * Everything here is idempotent and safe to run before every test.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { AVATAR_LOCAL, DUMMY_CONTACTS, REMOTE_LOCATION, TEST_LOCATION } from './device-data';

export { REMOTE_LOCATION, TEST_LOCATION };

const SDK = process.env.ANDROID_HOME ?? path.join(process.env.HOME ?? '', 'Library/Android/sdk');
const ADB = path.join(SDK, 'platform-tools', 'adb');

function adb(...args: string[]): string {
  const serial = process.env.ANDROID_DEVICE_ID || process.env.DEVICE_ID;
  const full = serial ? ['-s', serial, ...args] : args;
  return execFileSync(ADB, full, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const tryAdb = (...args: string[]) => {
  try {
    return adb(...args);
  } catch {
    return '';
  }
};

/** Runtime permissions the app asks for during onboarding and Kutcom creation. */
const PERMISSIONS = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.READ_CONTACTS',
  'android.permission.CAMERA',
  'android.permission.READ_MEDIA_IMAGES',
];

/** Pre-grant permissions (clearAppData resets them, so call this after every clear). */
export function grantPermissions(pkg: string) {
  for (const p of PERMISSIONS) tryAdb('shell', 'pm', 'grant', pkg, p);
}

export const AVATAR_ON_DEVICE = '/sdcard/Pictures/kutcom-avatar.jpg';

function seedContacts() {
  const existing = tryAdb('shell', 'content', 'query', '--uri', 'content://com.android.contacts/data/phones',
    '--projection', 'display_name');
  for (const c of DUMMY_CONTACTS) {
    if (existing.includes(c.name)) continue;
    adb('shell', 'content', 'insert', '--uri', 'content://com.android.contacts/raw_contacts',
      '--bind', 'account_type:n:', '--bind', 'account_name:n:');
    const rows = adb('shell', 'content', 'query', '--uri', 'content://com.android.contacts/raw_contacts',
      '--projection', '_id', '--sort', '_id\\ DESC'); // adb shell re-splits on spaces
    const id = /_id=(\d+)/.exec(rows)?.[1];
    if (!id) throw new Error('Could not create a raw contact on the emulator');
    const name = c.name.replace(/ /g, '\\ '); // adb shell re-splits on spaces
    adb('shell', 'content', 'insert', '--uri', 'content://com.android.contacts/data',
      '--bind', `raw_contact_id:i:${id}`, '--bind', 'mimetype:s:vnd.android.cursor.item/name', '--bind', `data1:s:${name}`);
    adb('shell', 'content', 'insert', '--uri', 'content://com.android.contacts/data',
      '--bind', `raw_contact_id:i:${id}`, '--bind', 'mimetype:s:vnd.android.cursor.item/phone_v2',
      '--bind', `data1:s:${c.phone}`, '--bind', 'data2:i:2');
  }
}

function pushAvatar() {
  const local = AVATAR_LOCAL;
  if (!existsSync(local)) throw new Error(`Missing ${local}`);
  if (tryAdb('shell', 'ls', AVATAR_ON_DEVICE).includes('kutcom-avatar')) return;
  adb('push', local, AVATAR_ON_DEVICE);
  tryAdb('shell', 'am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE',
    '-d', `file://${AVATAR_ON_DEVICE}`);
}

/** One-time device setup: location on + fixed, dummy contacts, a gallery image, no animations. */
export function prepareDevice() {
  tryAdb('shell', 'cmd', 'location', 'set-location-enabled', 'true');
  tryAdb('emu', 'geo', 'fix', String(TEST_LOCATION.lon), String(TEST_LOCATION.lat));
  for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) {
    tryAdb('shell', 'settings', 'put', 'global', k, '0');
  }
  seedContacts();
  pushAvatar();
}

/** Set the emulator GPS fix (defaults to the Hyderabad test location). */
export function setLocation(loc: { lat: number; lon: number } = TEST_LOCATION) {
  tryAdb('emu', 'geo', 'fix', String(loc.lon), String(loc.lat));
}

