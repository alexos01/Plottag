# Building the Android and iPhone apps

The `mobile/` folder holds a real Android Studio project (`mobile/android`) and a real Xcode project (`mobile/ios`), made with [Capacitor](https://capacitorjs.com). Both contain the same app as the website, packed inside the app, so it opens without a signal.

## Before you start
- Install **Node.js 24 or newer**.
- Keep the project **outside OneDrive** when you build (for example `C:\dev\Plottag`). OneDrive locks files while Android Studio works and builds fail.
- Android Studio with its Android SDK needs roughly 10 GB or more of free disk space.
- `PUBLIC_URL` in `config.js` must be the live address. QR tags and email links use it.

## First time, and after every change to the website files
    cd mobile
    npm ci          (first time only)
    npm run sync

`npm run sync` copies the website into both apps. If you skip it, Android Studio and Xcode fail or show the old version.

## Android (Windows, Mac or Linux)
1. Install the latest Android Studio. Choose **Open** and pick the folder `mobile/android`.
2. Wait for the Gradle sync. Accept any SDK version it offers to install.
3. Plug in a phone with USB debugging on and press **Run**.
4. For Google Play: **Build, Generate Signed App Bundle**. Create a key the first time, and back up the key file and its passwords. Every future update needs the same key. Never put it in GitHub.

## iPhone (Mac only)
Apple only allows iPhone apps to be built on a Mac with Xcode.
1. On the Mac, run the two commands above. Open `mobile/ios/App/App.xcodeproj` in Xcode.
2. Select the **App** target, then **Signing & Capabilities**, and choose your team.
3. Pick a phone or simulator and press **Run**. For the App Store: **Product, Archive** (needs a paid Apple Developer account).

## App ID and version
- The ID on both is `io.github.alexos01.twa`, the same as the earlier PWABuilder package. If that app is already on Google Play, keep this ID **and** sign with the same key. If nothing is published yet, you can still pick a nicer ID. Once published it can never change.
- Raise the version for each store upload: `versionCode` and `versionName` in `mobile/android/app/build.gradle`, and **Version** and **Build** in Xcode.

## What differs from the website
| Feature | In the apps |
|---|---|
| Job reminders | Set on the phone for 7:00 on the due day. They work offline |
| Weather and message push when the app is closed | **Not included.** The website's web push does not work inside an app. It needs a Firebase project and a change to `supabase/functions/notify` |
| QR scanning | Built-in reader, works on iPhone and Android |
| Exports and QR codes | Open the phone's share sheet |
| Printing | Website only |
| Robot check on sign-in | Comes from `captcha.html` on the live site, so the live site must be up to date. No extra hostname is needed in Cloudflare |
| Email confirmation and password reset | The link opens the website. The person then returns to the app and signs in |
| Scanning a tag with the phone's own camera | Opens the website, not the app |

## Test on real phones before you publish
Sign in, scan a tag, take a plot photo, use location, export the CSV, plan a job for tomorrow and check the 7:00 reminder, use airplane mode, and switch between the white and black themes.

## Build online, without Android Studio or a Mac
GitHub compiles both apps after each push to `main` that changes the app (`.github/workflows/mobile.yml`). To get the Android test app, open the repo on GitHub, then **Actions, Mobile apps**, the latest run, and **Artifacts**. Unzip it and install `app-debug.apk` on a phone. Uninstall any earlier PlotTag app first, because each test build has a different signature. It is for testing only and cannot go on Google Play. The iPhone build only proves that the app compiles.
