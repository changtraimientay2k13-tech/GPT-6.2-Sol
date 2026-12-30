# GPT-6.2 Sol iOS wrapper (Capacitor)

Wrapper Capacitor cho app iOS. App mở trực tiếp website đã deploy:

- URL: `https://gpt-6-2-sol-yo3a.vercel.app`
- Cấu hình: `ios-wrapper/capacitor.config.ts` (`APP_URL`, `appId`, `appName`)
- Bundle ID: `com.changtraimientay2k13.gpt62sol`
- Plugin Lưu video vào Ảnh: `@capacitor-community/media`

Không có `PIXAZO_API_KEY`, `OPENROUTER_API_KEY` hay key nào trong project iOS. Các key này nằm trên Vercel.

## Cách 1: GitHub Actions xuất IPA unsigned (không cần Mac)

1. Push code lên `main` (hoặc bấm **Run workflow** ở tab Actions).
2. Mở workflow **Build GPT-6.2 Sol Unsigned IPA**.
3. Tải artifact `GPT-6.2-Sol-unsigned-IPA` (giữ 7 ngày).
4. Ký IPA trên máy: dùng Sideloadly, AltStore, TrollStore hoặc Xcode.

## Cách 2: Build trên Mac bằng script

Yêu cầu: macOS, Xcode, Node.js, CocoaPods (`brew install cocoapods`).

```bash
# IPA unsigned (không cần tài khoản Apple)
bash ios-wrapper/scripts/build-ios-ipa.sh unsigned

# IPA ký development (cài máy đã đăng ký)
APPLE_TEAM_ID=XXXXXXXXXX bash ios-wrapper/scripts/build-ios-ipa.sh development

# IPA ký ad-hoc (phân phối thiết bị đã đăng ký)
APPLE_TEAM_ID=XXXXXXXXXX bash ios-wrapper/scripts/build-ios-ipa.sh adhoc

# IPA cho App Store Connect / TestFlight
APPLE_TEAM_ID=XXXXXXXXXX bash ios-wrapper/scripts/build-ios-ipa.sh appstore
```

File IPA nằm trong `ios-wrapper/` (unsigned) hoặc `ios-wrapper/build/export/` (có ký).
Script cũng thêm mô tả quyền Ảnh vào `Info.plist` và đặt app icon.

## Cách 3: Lệnh thủ công (tương đương workflow)

```bash
cd ios-wrapper
npm install
npx cap add ios        # chỉ lần đầu
npx cap sync ios
(cd ios/App && pod install --repo-update)

# Unsigned
xcodebuild \
  -workspace ios/App/App.xcworkspace \
  -scheme App \
  -configuration Release \
  -sdk iphoneos \
  -derivedDataPath build \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" AD_HOC_CODE_SIGNING_ALLOWED=NO \
  build

mkdir -p Payload
cp -R build/Build/Products/Release-iphoneos/App.app Payload/
zip -qry GPT-6.2-Sol-unsigned.ipa Payload

# Signed (archive + export)
xcodebuild -workspace ios/App/App.xcworkspace -scheme App \
  -configuration Release -sdk iphoneos \
  -archivePath build/GPT-6.2-Sol.xcarchive \
  DEVELOPMENT_TEAM=XXXXXXXXXX CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates archive

xcodebuild -exportArchive \
  -archivePath build/GPT-6.2-Sol.xcarchive \
  -exportOptionsPlist build/ExportOptions.plist \
  -exportPath build/export -allowProvisioningUpdates
```

Hoặc mở bằng Xcode để ký tay:

```bash
cd ios-wrapper
npx cap open ios
```

Trong Xcode: chọn target **App** → **Signing & Capabilities** → chọn Team → **Product > Archive** → **Distribute App**.

## Đăng nhập Google trong app

App dùng trình duyệt hệ thống để đăng nhập Google, sau đó quay lại app qua URL scheme `gpt62sol://auth-callback`.

Bắt buộc thêm trong Supabase Dashboard → Authentication → URL Configuration → Redirect URLs:

```
gpt62sol://auth-callback
```

Nếu thiếu dòng này, Google vẫn đăng nhập xong nhưng sẽ quay về trang web thay vì quay lại app. Đăng nhập bằng email và mật khẩu vẫn dùng được ngay.

## Lưu ý

- App cần internet. WebView tải `https://gpt-6-2-sol-yo3a.vercel.app`.
- Không đổi `PIXAZO_API_KEY` hay logic `ltx-video-2.5-pixazo` trong project iOS.
- Khi website Vercel cập nhật, app iOS lấy bản mới ngay, không cần build lại IPA.
- IPA unsigned không cài trực tiếp được; phải ký bằng tài khoản Apple.
- Không dùng logo OpenAI/ChatGPT. Dùng icon và tên riêng.
