import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.changtraimientay2k13.gpt62sol',
  appName: 'GPT-6.2 Sol',
  // Bundle the exported Next.js site inside the IPA. No remote website is opened.
  webDir: '../out',
  bundledWebRuntime: false
};

export default config;
