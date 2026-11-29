# Four Ferrets phone app (App Store + Google Play)

The app is the website's own pages packaged inside a real app (Capacitor 7). It talks to the live
server **https://fourferrets.net**, so the site must be online (deploy/README.md) before the stores review it.

| | |
|---|---|
| App name | Four Ferrets |
| App ID (both stores) | `net.fourferrets.app` (cannot change after publishing) |
| Android project | `app/android` |
| iPhone project | `app/ios` |
| Icon / launch screen sources | `app/resources` (`icon-only.png`, `icon-foreground.png`, `splash.png`, ...) |

## After changing the website
```bash
cd app
npm run sync          # copies ../frontend into the app (server: https://fourferrets.net) and updates both projects
```
Try the Android app before the website is online: start the backend on this computer, then
`npm run android:test` (talks to `http://<this computer's address>:5000`; plain http is allowed only in
this test build). **Never upload a test build**: run `npm run android` again before building for Google Play.

New icon or launch screen: replace the files in `app/resources` (a 1024×1024 logo works best), then `npm run icons`.

## Android (Google Play)
1. Install **Android Studio** (it includes the Java version needed).
2. `cd app && npm run android` (opens the project in Android Studio).
3. Android Studio → **Build → Generate Signed App Bundle** → create a new upload key (keep the `.jks` file and its
   passwords safe and backed up: every future update must be signed with it) → **release** → produces an `.aab` file.
4. Google Play Console ($25 once) → Create app → upload the `.aab` → fill in the store listing, content rating,
   data safety form and privacy policy link → send for review.
5. Each update: raise `versionCode` (and `versionName`) in `android/app/build.gradle`, then build again.

Google Play asks new apps to target the newest Android version. If the Console says the target is too old,
update Capacitor (needs Node 22): `npm i @capacitor/core@latest @capacitor/cli@latest @capacitor/android@latest @capacitor/ios@latest @capacitor/app@latest @capacitor/status-bar@latest @capacitor/splash-screen@latest && npx cap migrate`.

## iPhone (App Store)
Building for iPhone needs a Mac with Xcode, or an online build service with Macs (e.g. Codemagic, which can also build Android).
1. Apple Developer Program ($99/year) — as a company it needs a D-U-N-S number.
2. On the Mac: `cd app && npm install && npx cap sync ios && npx cap open ios` → Xcode → choose the team → **Product → Archive** → Distribute → App Store Connect.
3. App Store Connect → new app (ID `net.fourferrets.app`) → screenshots, description (Arabic + English), privacy details,
   a **test client login for the reviewers** → submit.

## What the stores check (already done in the app)
- **Delete my account** inside the app (clients: Account settings → Delete my account).
- Privacy page (the Privacy window; also put a privacy policy page link in both store listings).
- Works like an app: bottom tabs, launch screen, Android back button, no-internet notice, phone safe areas (notch).
- Login inside the app uses a token (cookies don't work in apps); the website keeps its secure cookie.

## Still to do later
- Phone notifications in the app (website notifications don't work inside apps): needs Firebase (Android) and
  an Apple push key, then the `@capacitor/push-notifications` plugin and a small server change.
