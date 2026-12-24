#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# Nâng iOS deployment target lên 15.0 trong Podfile / project nếu cần
if [ -f "ios/App/Podfile" ]; then
  sed -i '' "s/platform :ios, '[0-9.]*'/platform :ios, '15.0'/g" ios/App/Podfile 2>/dev/null || true
  (cd ios/App && pod install)
fi
