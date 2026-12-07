#!/usr/bin/env bash
# Manually (re)install the APK on the running emulator.
# Usage: npm run apk:install [-- path/to/app.apk]
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

APK="${1:-${APK_PATH:-apps/app.apk}}"
ADB="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb"

[ -f "$APK" ] || { echo "✗ APK not found: $APK" >&2; exit 1; }

TARGET=()
[ -n "${DEVICE_ID:-}" ] && TARGET=(-s "$DEVICE_ID")

echo "▶ Installing $APK"
"$ADB" ${TARGET[@]+"${TARGET[@]}"} install -r -g "$APK"   # -r replace, -g grant runtime permissions
echo "✓ Installed"
