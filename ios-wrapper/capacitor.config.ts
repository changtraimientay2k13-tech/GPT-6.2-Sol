import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.changtraimientay2k13.gpt62sol',
  appName: 'GPT-6.2 Sol',
  webDir: 'www',
  server: {
    // Replace with the HTTPS URL of your deployed MyGPT website.
    url: 'https://YOUR-MYGPT-DOMAIN.vercel.app',
    cleartext: false
  }
};

export default config;
