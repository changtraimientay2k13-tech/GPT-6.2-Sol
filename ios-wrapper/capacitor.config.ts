import type { CapacitorConfig } from '@capacitor/cli';

// Live website that the iOS app opens.
export const APP_URL = 'https://gpt-6-2-sol-yo3a.vercel.app';

const config: CapacitorConfig = {
  appId: 'com.changtraimientay2k13.gpt62sol',
  appName: 'GPT-6.2 Sol',
  // Keep local files as fallback; the app loads APP_URL in the WebView.
  webDir: 'www',
  server: {
    url: APP_URL,
    cleartext: false,
    allowNavigation: ['gpt-6-2-sol-yo3a.vercel.app'],
  },
};

export default config;
