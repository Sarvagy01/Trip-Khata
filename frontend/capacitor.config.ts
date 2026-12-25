import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tripkhata.app',
  appName: 'TripKhata',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
