# The phone app

The app for Android and the iPhone shows the same pages as the website, made with [Capacitor](https://capacitorjs.com). The pages are inside the app, and it talks to the API of your site.

It can do some things that the website cannot:

- a daily reminder
- pages you opened stay readable without a connection
- sharing through the phone, and a short vibration with every result
- the login is kept in the protected storage of the phone
- the back button closes what is open

| Path | Contents |
| --- | --- |
| `../frontend/` | The pages. `npm run build:app` builds them for the app |
| `../frontend/.env.app` | The address of your site. The app has to know it |
| `src/native.js` | Everything that needs the phone |
| `android/`, `ios/` | The two projects for Google Play and the App Store |
| `store/` | Texts and pictures for both stores |

## Build it

You need Node 24. For Android also JDK 21 and the Android SDK 37, for the iPhone a Mac with Xcode 27.

```
npm --prefix ../frontend install
npm install
npm run sync
```

Run `npm run sync` again after every change to the pages.

**Android**, to try it on a phone or in an emulator:

```
cd android && ./gradlew installDebug
```

**iPhone**: `npx cap open ios`, choose your team under *Signing & Capabilities*, then press Run.

To test against an API on your own computer, build with its address and forward the port to the phone:

```
VITE_API_URL=http://localhost:8080 npm run sync
adb reverse tcp:8080 tcp:8080
```

## Release it

1. Raise the version: `versionCode` and `versionName` in `android/app/build.gradle`, `CURRENT_PROJECT_VERSION` and `MARKETING_VERSION` in the Xcode project.
2. **Android.** Make a key once and keep it safe. Without it you cannot send updates:

   ```
   keytool -genkeypair -keystore codesphere.jks -alias codesphere -keyalg RSA -keysize 4096 -validity 20000
   ```

   Then build the file for Google Play. It ends up in `android/app/build/outputs/bundle/release/`:

   ```
   export CODESPHERE_KEY=/path/to/codesphere.jks CODESPHERE_KEY_PASSWORD=...
   cd android && ./gradlew bundleRelease
   ```

   People can also install the app without Google Play. `./gradlew assembleRelease` builds `android/app/build/outputs/apk/release/app-release.apk`. Put it on your server as `download/codesphere.apk` in the folder of CodeSphere, and the page `/app` of your site offers it.

3. **iPhone.** In Xcode choose *Any iOS Device*, then *Product > Archive* and *Distribute App*.

The texts and answers that both stores ask for are in [store/listing.md](store/listing.md).

## Use it for your own site

Change the address in `../frontend/.env.app`, and the ID `io.github.s4yush.codesphere` in `capacitor.config.json`, `android/`, `ios/` and `appLink` in `../backend/handlers/google.go`. An app ID can never be changed after the first release.

Use a domain that stays yours. An installed app keeps asking the address it was built with.
