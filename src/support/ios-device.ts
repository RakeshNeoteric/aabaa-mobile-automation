/**
 * iOS simulator preparation through `xcrun simctl`: the iOS counterpart of android-device.ts.
 * Everything here is idempotent and safe to run before every test.
 *
 * Differences from Android:
 * - Notification and camera permissions can't be pre-granted with simctl. The notification prompt
 *   is answered by the `allowSystemAlertIfShown` helper (fixtures); the simulator has no camera.
 * - Clearing app data: mobilecli's clear may not support iOS, so `resetApp` falls back to
 *   uninstall + reinstall. The keychain survives uninstall on iOS (a saved login token would too),
 *   so it is reset as well.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { env } from '../../config/env';
import { AVATAR_LOCAL, DUMMY_CONTACTS, TEST_LOCATION } from './device-data';

function simctl(...args: string[]): string {
  return execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const trySimctl = (...args: string[]) => {
  try {
    return simctl(...args);
  } catch {
    return '';
  }
};

/** UDID of the simulator under test: IOS_DEVICE_ID, else the booted one matching IOS_DEVICE_NAME. */
export function simulatorId(): string {
  if (env.ios.deviceId) return env.ios.deviceId;
  const devices = JSON.parse(simctl('list', 'devices', 'booted', '-j')).devices as Record<string, { udid: string; name: string }[]>;
  const booted = Object.values(devices).flat();
  const match = booted.find((d) => env.ios.deviceName.test(d.name)) ?? booted[0];
  if (!match) throw new Error('No booted iOS simulator. Run: npm run simulator');
  return match.udid;
}

const deviceDataDir = (udid: string) =>
  path.join(os.homedir(), 'Library/Developer/CoreSimulator/Devices', udid, 'data');

/** Privacy services the app uses (onboarding, Kutcom location, contacts, avatar from gallery). */
const SERVICES = ['location', 'location-always', 'contacts', 'photos'];

/** Pre-grant permissions (a reinstall resets them, so call this after every reset). */
export function grantPermissions(bundleId: string, udid = simulatorId()) {
  for (const s of SERVICES) trySimctl('privacy', udid, 'grant', s, bundleId);
}

/** Set the simulator GPS fix (defaults to the Hyderabad test location). */
export function setLocation(loc: { lat: number; lon: number } = TEST_LOCATION, udid = simulatorId()) {
  trySimctl('location', udid, 'set', `${loc.lat},${loc.lon}`);
}

/** True if the simulator's address book already has this contact name (read-only query). */
function hasContact(udid: string, name: string): boolean {
  const db = path.join(deviceDataDir(udid), 'Library/AddressBook/AddressBook.sqlitedb');
  if (!existsSync(db)) return false; // never let sqlite3 create the file
  const [first, ...rest] = name.split(' ');
  const q = (v: string) => `'${v.replace(/'/g, "''")}'`;
  try {
    const out = execFileSync('/usr/bin/sqlite3', ['-readonly', db,
      `SELECT count(*) FROM ABPerson WHERE First=${q(first)} AND Last=${q(rest.join(' '))};`], { encoding: 'utf8' });
    return Number(out.trim()) > 0;
  } catch {
    return false;
  }
}

/** Dummy contacts for the Neighbours / Tuds steps, added as vCards. */
function seedContacts(udid: string) {
  const missing = DUMMY_CONTACTS.filter((c) => !hasContact(udid, c.name));
  if (missing.length === 0) return;
  const dir = mkdtempSync(path.join(os.tmpdir(), 'qa-contacts-'));
  const files = missing.map((c, i) => {
    const [first, ...rest] = c.name.split(' ');
    const file = path.join(dir, `contact-${i}.vcf`);
    writeFileSync(file, ['BEGIN:VCARD', 'VERSION:3.0', `N:${rest.join(' ')};${first};;;`, `FN:${c.name}`,
      `TEL;TYPE=CELL:${c.phone}`, 'END:VCARD', ''].join('\r\n'));
    return file;
  });
  simctl('addmedia', udid, ...files);
}

/** The avatar image for "Kutcom Avatar" (added once; a marker file avoids duplicates). */
function addAvatar(udid: string) {
  const marker = path.join(deviceDataDir(udid), '.qa-avatar-added');
  if (existsSync(marker)) return;
  if (!existsSync(AVATAR_LOCAL)) throw new Error(`Missing ${AVATAR_LOCAL}`);
  simctl('addmedia', udid, AVATAR_LOCAL);
  writeFileSync(marker, new Date().toISOString());
}

/**
 * Install apps/Runner.app with simctl (mobilewright's installApps only takes .zip files).
 * Skipped when this exact build is already installed (build time stored in a marker file).
 */
export function installAppIfChanged(udid = simulatorId()) {
  const app = env.ios.appPath;
  if (!env.ios.install || !existsSync(app) || !env.ios.bundleId) return;
  const stamp = `${env.ios.bundleId}@${statSync(path.join(app, '_CodeSignature/CodeResources')).mtimeMs}`;
  const marker = path.join(deviceDataDir(udid), '.qa-installed-app');
  const installed = trySimctl('get_app_container', udid, env.ios.bundleId).trim() !== '';
  if (installed && existsSync(marker) && readFileSync(marker, 'utf8') === stamp) return;
  console.log(`Installing ${path.basename(app)} on the simulator…`);
  simctl('install', udid, app);
  writeFileSync(marker, stamp);
}

/** One-time simulator setup: app install, location fix, dummy contacts, a gallery image, permissions. */
export function prepareSimulator() {
  const udid = simulatorId();
  installAppIfChanged(udid);
  setLocation(TEST_LOCATION, udid);
  seedContacts(udid);
  addAvatar(udid);
  if (env.ios.bundleId) grantPermissions(env.ios.bundleId, udid);
}

/**
 * Wipe the app's data. Tries mobilecli's clear first; if iOS doesn't support it, reinstalls the app.
 * Always resets the keychain, so a stored login token can't survive.
 */
export async function resetApp(device: { clearAppData(id: string): Promise<void>; terminateApp(id: string): Promise<void> }, bundleId: string) {
  const udid = simulatorId();
  await device.terminateApp(bundleId).catch(() => {});
  trySimctl('keychain', udid, 'reset');
  try {
    await device.clearAppData(bundleId);
  } catch {
    if (!existsSync(env.ios.appPath)) throw new Error(`Can't reset ${bundleId}: no app at ${env.ios.appPath} to reinstall`);
    trySimctl('uninstall', udid, bundleId);
    simctl('install', udid, env.ios.appPath);
  }
  grantPermissions(bundleId, udid);
  setLocation(TEST_LOCATION, udid);
}
