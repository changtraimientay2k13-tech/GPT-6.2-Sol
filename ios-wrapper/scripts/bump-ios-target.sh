#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

APP_DIR="ios/App/App"
PLIST="$APP_DIR/Info.plist"
SCENE_FILE="$APP_DIR/SceneDelegate.swift"

cat << 'EOF' > "$SCENE_FILE"
import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = (scene as? UIWindowScene) else { return }
        if window == nil {
            let w = UIWindow(windowScene: windowScene)
            w.rootViewController = CAPBridgeViewController()
            self.window = w
            w.makeKeyAndVisible()
        }
    }
}
EOF

python3 - << 'PY'
from pathlib import Path
import uuid

pbxproj_path = Path("ios/App/App.xcodeproj/project.pbxproj")
text = pbxproj_path.read_text(encoding="utf-8")

if "SceneDelegate.swift" not in text:
    file_ref = uuid.uuid4().hex[:24].upper()
    build_file = uuid.uuid4().hex[:24].upper()

    text = text.replace(
        "/* Begin PBXBuildFile section */\n",
        f"/* Begin PBXBuildFile section */\n\t\t{build_file} /* SceneDelegate.swift in Sources */ = {{isa = PBXBuildFile; fileRef = {file_ref} /* SceneDelegate.swift */; }};\n",
        1,
    )
    text = text.replace(
        "/* Begin PBXFileReference section */\n",
        f"/* Begin PBXFileReference section */\n\t\t{file_ref} /* SceneDelegate.swift */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = SceneDelegate.swift; sourceTree = \"<group>\"; }};\n",
        1,
    )
    marker = "/* Sources */ = {\n\t\t\tisa = PBXSourcesBuildPhase;\n"
    idx = text.find(marker)
    if idx != -1:
        files_idx = text.find("files = (\n", idx)
        if files_idx != -1:
            insert_at = files_idx + len("files = (\n")
            text = text[:insert_at] + f"\t\t\t\t{build_file} /* SceneDelegate.swift in Sources */,\n" + text[insert_at:]

    pbxproj_path.write_text(text, encoding="utf-8")
PY

/usr/libexec/PlistBuddy -c "Delete :UIApplicationSceneManifest" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :UIApplicationSceneManifest dict" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UIApplicationSceneManifest:UIApplicationSupportsMultipleScenes bool false" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UIApplicationSceneManifest:UISceneConfigurations dict" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0 dict" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneConfigurationName string Default Configuration" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneDelegateClassName string \$(PRODUCT_MODULE_NAME).SceneDelegate" "$PLIST"

xcodebuild \
  -workspace ios/App/App.xcworkspace \
  -scheme App \
  -configuration Release \
  -sdk iphoneos \
  -archivePath build/App.xcarchive \
  IPHONEOS_DEPLOYMENT_TARGET=15.0 \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" \
  AD_HOC_CODE_SIGNING_ALLOWED=NO \
  archive

APP_PATH="build/App.xcarchive/Products/Applications/App.app"
test -d "$APP_PATH"
test -f "$APP_PATH/Info.plist"

rm -rf Payload GPT-6.2-Sol-unsigned.ipa
mkdir -p Payload
cp -R "$APP_PATH" Payload/
/usr/bin/zip -qry GPT-6.2-Sol-unsigned.ipa Payload
