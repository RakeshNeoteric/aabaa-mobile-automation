#!/usr/bin/env bash
# Boot an iOS simulator (if none is booted) and wait until it is ready.
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

APP="${IOS_APP_PATH:-apps/Runner.app}"
if [ ! -d "$APP" ] && [ -z "${IOS_BUNDLE_ID:-}" ]; then
  echo "✗ No iOS app build found at $APP" >&2
  echo "  Copy the iOS simulator build there (a .app folder, not an .ipa), e.g.:" >&2
  echo "    cp -R /path/to/Runner.app apps/Runner.app" >&2
  exit 1
fi

if xcrun simctl list devices booted | grep -q "(Booted)"; then
  echo "✓ Simulator already booted:"
  xcrun simctl list devices booted | grep "(Booted)"
  open -a Simulator 2>/dev/null || open -a "$(xcode-select -p)/../Applications/DeviceHub.app" 2>/dev/null || echo "  (no Simulator / Device Hub app found: running headless, tests are unaffected)"
  exit 0
fi

NAME="${IOS_DEVICE_NAME:-iPhone}"
UDID="${IOS_DEVICE_ID:-$(xcrun simctl list devices available | grep -E "^\s+${NAME}" | head -1 | grep -oE '[0-9A-F-]{36}')}"
if [ -z "$UDID" ]; then
  echo "✗ No available simulator matching '$NAME'. Create one in Xcode > Window > Devices and Simulators." >&2
  exit 1
fi

echo "▶ Booting simulator $UDID"
xcrun simctl boot "$UDID"
open -a Simulator 2>/dev/null || open -a "$(xcode-select -p)/../Applications/DeviceHub.app" 2>/dev/null || echo "  (no Simulator / Device Hub app found: running headless, tests are unaffected)"
xcrun simctl bootstatus "$UDID" -b > /dev/null
echo "✓ Simulator ready"
