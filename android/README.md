# Android app

Secret Santa House as its own app, not running inside a browser. One Activity
(`app/src/main/java/.../MainActivity.java`) holds a WebView that loads the live Worker directly. Pages, the login
cookie, WebSockets and the 3D house all talk to the Cloudflare server as on the web, so every `npm run deploy` updates
the app too. Nothing on the server had to change.

The WebView can't do three things by itself, so the app does them natively:

| What | How |
|---|---|
| Sign in with Google | Google blocks its web button inside apps. The app serves `assets/gsi-shim.js` in place of `accounts.google.com/gsi/client`: same `initialize`/`renderButton` API, but the button runs Android's Credential Manager and gives the page a real Google ID token for the web client ID. `/auth/google` checks it as before. |
| Share / copy invite link | `assets/bridge.js` (runs only on the site's origin) routes `navigator.share` to Android's share sheet and `navigator.clipboard.writeText` to the clipboard. |
| Voice call in a game | The page asks for the microphone, the app asks Android (`onPermissionRequest`). Only for the site itself, and only from version 2.3 on. |
| Other links (WhatsApp, …) | Open in their own apps. |

- Server address: `siteHost` in `app/build.gradle.kts`.
- Package: `com.secretsantahouse.app`.

## Google sign-in needs one setup step
In Google Cloud Console, in the **same project** as the web client ID, go to APIs & Services → Credentials →
Create credentials → OAuth client ID → **Android**:
- Package name: `com.secretsantahouse.app`
- SHA-1: `2F:1B:2B:32:B7:04:A9:EA:65:FF:50:50:D2:5D:F2:73:6F:B6:67:70`

Without it, picking an account fails with a "not ready" message. Guests (name + PIN) work regardless.

## Build
    cd android
    JAVA_HOME=/snap/android-studio/current/jbr ./gradlew assembleRelease
    # → app/build/outputs/apk/release/app-release.apk

To publish a new version: raise `versionCode` in `app/build.gradle.kts`, then rebuild and
copy the new file over the one people download from the website:

    cp app/build/outputs/apk/release/app-release.apk ../public/SecretSantaHouse.apk

Then deploy the site. That's only needed when the app
itself changes. Website changes reach the app with a normal deploy.

## Signing key (back it up)
`release.keystore` and `keystore.properties` are git-ignored. Keep a copy somewhere safe: an update only installs
over the app when it's signed with the same key, and the SHA-1 above belongs to this key. The SHA-256 in
`public/.well-known/assetlinks.json` belongs to it too. That file lets invite links open in the app.
