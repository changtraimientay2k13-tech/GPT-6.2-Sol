# MyGPT iOS wrapper (Capacitor)

This project packages the deployed MyGPT website as an iOS app shell. It does not contain an API key.
The website/backend must already be deployed (for example on Vercel).

## 1. Set your website URL
Edit `capacitor.config.ts` and replace `https://YOUR-MYGPT-DOMAIN.vercel.app` with your deployed HTTPS URL.

## 2. Requirements
- A Mac with Xcode installed
- Node.js and npm
- Apple ID for device testing
- Apple Developer Program membership for normal App Store distribution
- An iPhone connected to the Mac for device testing

## 3. Generate the iOS project
From this folder, run:

```bash
npm install
npx cap add ios
npx cap sync ios
npx cap open ios
```

In Xcode:
1. Select the App target.
2. Set a unique Bundle Identifier, e.g. `com.yourname.mygptsol`.
3. Select your Apple Development Team under Signing & Capabilities.
4. Connect your iPhone and press Run to install a development build.
5. For an IPA/archive: Product > Archive, then Distribute App. Choose the distribution method available to your account.

## 4. Important
- This wrapper opens your deployed MyGPT web app. The A6API key stays on the server as Vercel environment variables.
- Do not put A6API keys in this iOS project or GitHub.
- The app requires internet access.
- A development-signed build is not the same as an App Store release.
- For App Store submission, review Apple's current guidelines and provide appropriate privacy disclosures.
- Do not use OpenAI/ChatGPT logos or imply this is an official OpenAI app. Use your own app icon and branding.
