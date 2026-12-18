/**
 * Capacitor & Native Android WebView Configuration
 * App-ID: dev.paul1064.amenti ("AMENTI: Schüler des Thoth")
 */
const config = {
  appId: 'dev.paul1064.amenti',
  appName: 'Schüler des Thoth',
  webDir: 'dist',
  backgroundColor: '#070D0B',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: true
  },
  server: {
    androidScheme: 'https',
    hostname: 'amenti.local'
  }
};

export default config;
