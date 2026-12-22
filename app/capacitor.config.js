// Phone app settings (Capacitor). Normal builds talk to the live https server.
// Test builds (npm run android:test) talk to this computer over plain http, which Android blocks
// unless allowed: that permission is added ONLY for test builds, never for the store version.
const testServer = /^http:\/\//i.test(process.env.FF_SERVER || '');

module.exports = {
  appId: 'net.fourferrets.app',
  appName: 'Four Ferrets',
  webDir: 'www',
  // Test builds run the app itself over http too: an https app page may not show http pictures (offer photos
  // from the test server were blocked as "mixed content"). Store builds stay https.
  server: { androidScheme: testServer ? 'http' : 'https', ...(testServer ? { cleartext: true } : {}) },
  // Android 15+ draws apps under the status and navigation bars (Android 16 apps can't opt out): keep the page
  // between them, as before.
  android: { backgroundColor: '#f3eee1', adjustMarginsForEdgeToEdge: 'auto', ...(testServer ? { allowMixedContent: true } : {}) },
  ios: { backgroundColor: '#f3eee1', contentInset: 'never' },
  plugins: {
    SplashScreen: { launchShowDuration: 3000, launchAutoHide: true, backgroundColor: '#f3eee1', showSpinner: false, androidScaleType: 'CENTER_INSIDE' },
    StatusBar: { style: 'LIGHT', backgroundColor: '#f3eee1', overlaysWebView: false }
  }
};
