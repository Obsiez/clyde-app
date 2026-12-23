import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.clyde.ledger',
  appName: 'CLYDE',
  webDir: 'dist',
  server: {
    // Keep a stable HTTPS origin across updates so Firestore IndexedDB & localStorage persist
    androidScheme: 'https',
    hostname: 'localhost',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0D0D0E',
    captureInput: true,
    webContentsDebuggingEnabled: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: false,
      backgroundColor: '#0D0D0E',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
    StatusBar: {
      // Website background + grain texture seamlessly fills behind status bar;
      // --clyde-safe-top keeps all headers and content strictly below the notification bar
      overlaysWebView: true,
      backgroundColor: '#00000000',
      style: 'DARK',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_clyde',
      iconColor: '#FFFFFF',
      sound: 'default',
    },
    FirebaseAuthentication: {
      // Uses Android native Credential Manager account picker (no Chrome redirect)
      // and passes the Google idToken straight to the Firebase Web JS SDK
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
