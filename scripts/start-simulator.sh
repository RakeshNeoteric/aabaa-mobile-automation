#!/usr/bin/env bash
# Boot an iOS simulator (if none is booted) and wait until it is ready.
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

if xcrun simctl list devices booted | grep -q "(Booted)"; then
  echo "✓ Simulator already booted:"
  xcrun simctl list devices booted | grep "(Booted)"
  open -a Simulator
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
open -a Simulator
xcrun simctl bootstatus "$UDID" -b > /dev/null
echo "✓ Simulator ready"
