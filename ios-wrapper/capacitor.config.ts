import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.changtraimientay2k13.gpt62sol',
  appName: 'GPT-6.2 Sol',
  // Bundle the exported Next.js UI. OAuth returns to the deployed app origin,
  // which is explicitly allowed below so it remains in the Capacitor WebView.
  webDir: '../out',
  bundledWebRuntime: false,
  server: {
    allowNavigation: [
      'gpt-6-2-sol-yo3a-git-feature-member-portal-wallet-gpt-62-sol.vercel.app',
      '*.supabase.co',
      'accounts.google.com',
    ],
  },
};

export default config;
