#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../ios/App"

# Nâng deployment target trong App.xcodeproj
sed -i '' 's/IPHONEOS_DEPLOYMENT_TARGET = 13\.[0-9];/IPHONEOS_DEPLOYMENT_TARGET = 15.0;/g' App.xcodeproj/project.pbxproj

# Nâng platform trong Podfile nếu có
if grep -q "platform :ios" Podfile; then
  sed -i '' "s/platform :ios, '[0-9.]*'/platform :ios, '15.0'/g" Podfile
fi

# Chỉ thêm post_install nếu Podfile chưa có
if ! grep -q "post_install do |installer|" Podfile; then
  cat << 'EOF' >> Podfile

post_install do |installer|
installer.pods_project.targets.each do |target|
target.build_configurations.each do |config|
  current = config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'].to_f
  if current < 15.0
    config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'
  end
end
end
end
EOF
fi

pod install
