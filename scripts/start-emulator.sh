#!/usr/bin/env bash
# Boot an Android emulator (if none is running) and wait until it has fully booted.
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
EMULATOR="$SDK/emulator/emulator"
ADB="$SDK/platform-tools/adb"

if "$ADB" devices | grep -q '^emulator-.*device$'; then
  echo "✓ Emulator already running:"
  "$ADB" devices | grep '^emulator-'
  exit 0
fi

AVD="${ANDROID_AVD:-$("$EMULATOR" -list-avds | head -1)}"
if [ -z "$AVD" ]; then
  echo "✗ No AVD found. Create one in Android Studio > Device Manager." >&2
  exit 1
fi

echo "▶ Starting emulator: $AVD"
nohup "$EMULATOR" -avd "$AVD" -no-snapshot-load -no-snapshot-save -no-boot-anim -netdelay none -netspeed full \
  > "${TMPDIR:-/tmp}/emulator-$AVD.log" 2>&1 &

"$ADB" wait-for-device
printf "⏳ Waiting for boot"
for _ in $(seq 1 180); do
  if [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then
    echo
    # Turn off animations: makes tests faster and less flaky.
    "$ADB" shell settings put global window_animation_scale 0
    "$ADB" shell settings put global transition_animation_scale 0
    "$ADB" shell settings put global animator_duration_scale 0
    echo "✓ Emulator ready"
    "$ADB" devices | grep '^emulator-'
    exit 0
  fi
  printf "."
  sleep 2
done

echo
echo "✗ Emulator did not boot within 6 minutes." >&2
exit 1
