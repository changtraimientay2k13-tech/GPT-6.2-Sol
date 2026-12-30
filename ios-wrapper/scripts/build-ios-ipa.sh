#!/usr/bin/env bash
# Build an IPA for GPT-6.2 Sol on a Mac with Xcode + CocoaPods.
#
# Usage:
#   bash ios-wrapper/scripts/build-ios-ipa.sh unsigned
#   APPLE_TEAM_ID=XXXXXXXXXX bash ios-wrapper/scripts/build-ios-ipa.sh development
#   APPLE_TEAM_ID=XXXXXXXXXX bash ios-wrapper/scripts/build-ios-ipa.sh adhoc
#   APPLE_TEAM_ID=XXXXXXXXXX bash ios-wrapper/scripts/build-ios-ipa.sh appstore
#
# unsigned   : no Apple account needed; sign later with Sideloadly/AltStore/etc.
# development: installs on your own registered devices.
# adhoc      : installs on registered devices through a distribution profile.
# appstore   : upload to App Store Connect / TestFlight.
set -euo pipefail

cd "$(dirname "$0")/.."

MODE="${1:-unsigned}"
APP_NAME="GPT-6.2-Sol"
BUNDLE_ID="com.changtraimientay2k13.gpt62sol"
APP_URL="https://gpt-6-2-sol-yo3a.vercel.app"

if [ "$(uname -s)" != "Darwin" ]; then
  echo "ERROR: iOS builds need macOS with Xcode and CocoaPods." >&2
  exit 1
fi

command -v xcodebuild >/dev/null || { echo "ERROR: xcodebuild not found. Install Xcode." >&2; exit 1; }
command -v pod >/dev/null || { echo "ERROR: CocoaPods not found. Run: brew install cocoapods" >&2; exit 1; }

echo "App URL: $APP_URL"
echo "Bundle ID: $BUNDLE_ID"
echo "Mode: $MODE"

if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

if [ ! -d ios ]; then
  npx cap add ios
fi
npx cap sync ios

PLIST="ios/App/App/Info.plist"
/usr/libexec/PlistBuddy -c "Add :NSPhotoLibraryUsageDescription string Ứng dụng cần quyền truy cập ảnh để chọn ảnh tham chiếu cho video." "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Set :NSPhotoLibraryUsageDescription Ứng dụng cần quyền truy cập ảnh để chọn ảnh tham chiếu cho video." "$PLIST"
/usr/libexec/PlistBuddy -c "Add :NSPhotoLibraryAddUsageDescription string Ứng dụng cần quyền thêm video vào Thư viện ảnh khi bạn bấm Lưu video." "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Set :NSPhotoLibraryAddUsageDescription Ứng dụng cần quyền thêm video vào Thư viện ảnh khi bạn bấm Lưu video." "$PLIST"

# Register gpt62sol:// so Google OAuth can return from the system browser.
if ! /usr/libexec/PlistBuddy -c "Print :CFBundleURLTypes" "$PLIST" >/dev/null 2>&1; then
  /usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes array" "$PLIST"
  /usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0 dict" "$PLIST"
  /usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLName string com.changtraimientay2k13.gpt62sol" "$PLIST"
  /usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PLIST"
  /usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string gpt62sol" "$PLIST"
fi

ICON_SOURCE="$(find . -maxdepth 1 -type f -iname '*.png' ! -name 'AppIcon-1024.png' | head -n 1)"
if [ -n "$ICON_SOURCE" ]; then
  ICON_SET="ios/App/App/Assets.xcassets/AppIcon.appiconset"
  mkdir -p "$ICON_SET"
  sips -s format png -z 1024 1024 "$ICON_SOURCE" --out "$ICON_SET/AppIcon-1024.png"
  cat > "$ICON_SET/Contents.json" <<'EOF'
{
  "images": [
    {
      "filename": "AppIcon-1024.png",
      "idiom": "universal",
      "platform": "ios",
      "size": "1024x1024"
    }
  ],
  "info": {
    "author": "xcode",
    "version": 1
  }
}
EOF
fi

(cd ios/App && pod install --repo-update)

rm -rf build
mkdir -p build

if [ "$MODE" = "unsigned" ]; then
  xcodebuild \
    -workspace ios/App/App.xcworkspace \
    -scheme App \
    -configuration Release \
    -sdk iphoneos \
    -derivedDataPath build \
    CODE_SIGNING_ALLOWED=NO \
    CODE_SIGNING_REQUIRED=NO \
    CODE_SIGN_IDENTITY="" \
    AD_HOC_CODE_SIGNING_ALLOWED=NO \
    build

  rm -rf Payload "${APP_NAME}-unsigned.ipa"
  mkdir -p Payload
  cp -R build/Build/Products/Release-iphoneos/App.app Payload/
  /usr/bin/zip -qry "${APP_NAME}-unsigned.ipa" Payload
  rm -rf Payload
  echo "Created: ios-wrapper/${APP_NAME}-unsigned.ipa"
  exit 0
fi

if [ -z "${APPLE_TEAM_ID:-}" ]; then
  echo "ERROR: Set APPLE_TEAM_ID for a signed build." >&2
  exit 1
fi

case "$MODE" in
  development) EXPORT_METHOD="development" ;;
  adhoc) EXPORT_METHOD="ad-hoc" ;;
  appstore) EXPORT_METHOD="app-store-connect" ;;
  *) echo "ERROR: Unknown mode: $MODE" >&2; exit 1 ;;
esac

xcodebuild \
  -workspace ios/App/App.xcworkspace \
  -scheme App \
  -configuration Release \
  -sdk iphoneos \
  -archivePath "build/${APP_NAME}.xcarchive" \
  -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$APPLE_TEAM_ID" \
  CODE_SIGN_STYLE=Automatic \
  archive

cat > build/ExportOptions.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>${EXPORT_METHOD}</string>
  <key>teamID</key>
  <string>${APPLE_TEAM_ID}</string>
  <key>signingStyle</key>
  <string>automatic</string>
  <key>stripSwiftSymbols</key>
  <true/>
  <key>compileBitcode</key>
  <false/>
</dict>
</plist>
EOF

xcodebuild \
  -exportArchive \
  -archivePath "build/${APP_NAME}.xcarchive" \
  -exportOptionsPlist build/ExportOptions.plist \
  -exportPath build/export \
  -allowProvisioningUpdates

echo "Signed IPA files:"
find build/export -name '*.ipa' -maxdepth 1 -print
