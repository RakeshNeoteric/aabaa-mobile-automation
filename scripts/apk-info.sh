#!/usr/bin/env bash
# Print the package name and launch activity of an APK.
# Usage: npm run apk:info [-- path/to/app.apk]
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

APK="${1:-${APK_PATH:-apps/app.apk}}"
SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
AAPT="$(ls -d "$SDK"/build-tools/*/aapt | sort -V | tail -1)"

[ -f "$APK" ] || { echo "✗ APK not found: $APK" >&2; exit 1; }

"$AAPT" dump badging "$APK" | grep -E "^(package:|launchable-activity:|sdkVersion:|targetSdkVersion:|application-label:)"
