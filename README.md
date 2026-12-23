# GPT-6.2-Sol

Repository contains:
- Next.js web app using A6API (`app/`)
- Capacitor iOS wrapper (`ios-wrapper/`)
- GitHub Actions workflow to build an **unsigned** IPA (`.github/workflows/build-ios-unsigned.yml`)

## Important before building
1. Deploy this Next.js app to a host such as Vercel.
2. Set server environment variables on that host:
   - `A6API_API_KEY` = your private A6API key
   - `A6API_BASE_URL` = confirm the exact API base URL in your A6API dashboard
   - `A6API_MODEL` = the exact model ID available to your A6API account (currently configured default: `gpt-6.2-sol`)
3. Set `server.url` in `ios-wrapper/capacitor.config.ts` to your deployed HTTPS website URL.
4. Ensure `appId` in `ios-wrapper/capacitor.config.ts` matches the App ID allowed by your signing profile if you later sign through Xcode. For signing directly in ESign, use a compatible certificate/profile.

## Build
After the source is committed and `capacitor.config.ts` contains the deployed HTTPS URL:
- GitHub → Actions → Build unsigned iOS IPA → Run workflow.
- Download artifact `GPT-6.2-Sol-unsigned-IPA`.
- Import the IPA into ESign and sign it using your own valid certificate/profile.

This workflow intentionally builds an **unsigned** IPA. It does not store or use your private signing certificate. ESign performs the signing on-device.

## Security
- Never commit `.env.local`, API keys, `.p12` files, certificate passwords, or `.mobileprovision` files.
- Configure A6API credentials only as environment variables on the web hosting provider.
- A mobile wrapper loads the deployed website, so the website must remain online and the app needs internet access.
