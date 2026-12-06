import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.musicvisualizer.studio',
  appName: 'Music Visualizer Studio',
  webDir: 'dist',
  backgroundColor: '#05040b',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#05040b',
  },
};

export default config;
