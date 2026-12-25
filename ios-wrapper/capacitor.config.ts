import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.changtraimientay2k13.gpt62sol',
  appName: 'GPT-6.2 Sol',
  webDir: 'www',
  server: {
    // Point the iOS shell at the Video AI Studio branch deployment, not the old production site.
    url: 'https://gpt-6-2-sol-git-feature-video-ai-studio-gpt-62-sol.vercel.app',
    cleartext: false
  }
};

export default config;
