# Google Play release guide

Package `com.gtmaury.focuslofiroom`. Store copy is in [play-store-listing.md](play-store-listing.md), artwork in [store-assets/play](../store-assets/play/README.md).

## 1. Create the upload keystore (on your own computer)

Needs a JDK 17 or newer for `keytool`. Run this outside the repository:

```bash
keytool -genkeypair -v \
  -keystore focus-lofi-upload.jks -storetype PKCS12 \
  -alias focus-lofi-upload \
  -keyalg RSA -keysize 4096 -validity 10000
```

`keytool` asks for a password and your name details. With PKCS12 the key password is the same as the keystore password.

Encode the file as one line of base64.

Linux:

```bash
base64 -w0 focus-lofi-upload.jks > focus-lofi-upload.jks.base64
```

macOS:

```bash
base64 -i focus-lofi-upload.jks | tr -d '\n' > focus-lofi-upload.jks.base64
```

## 2. Add the four secrets

GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | contents of `focus-lofi-upload.jks.base64` |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_KEY_ALIAS` | `focus-lofi-upload` |
| `ANDROID_KEY_PASSWORD` | the same password as the keystore |

Then delete the `.base64` file.

**Back up `focus-lofi-upload.jks` and its password offline** (for example on an encrypted USB drive and in a password manager). Never commit it or send it to anyone.

**Keep Play App Signing enabled** (the default for new apps). Google holds the app signing key, and yours is only the upload key, so a lost or leaked upload key can be reset from Play Console.

## 3. Build the signed bundle

GitHub only offers **Run workflow** for workflow files that exist on the default branch. Until `.github/workflows/android-play-aab.yml` is on `main`, the workflow cannot be started.

1. **Actions → Android Play AAB → Run workflow**.
2. **Use workflow from**: the branch you want to release (currently `cursor/focus-lofi-room-mvp-d6d9`).
3. **version_code**: `1` for the first upload, then a higher number for every later upload.

If a secret is missing, the run stops in the first step and names it. There is no debug-signing fallback.

When the run is green:

1. Download the artifact `focus-lofi-room-play-aab-<versionCode>` from the run page and unzip it. Inside is `app-release.aab`.
2. Read the run **Summary**: package, `versionCode`, `targetSdk`, ABIs, 16 KB alignment, tips disabled, and the **upload certificate SHA-256**. Save that fingerprint. After the first upload it must match the upload key certificate shown in Play Console's App signing page.

The job log of **Verify signed bundle** also lists every permission in the manifest.

## 4. Play Console: closed testing checklist

Personal developer accounts created after November 13, 2023 must run a closed test with **at least 12 testers opted in for 14 continuous days** before they can apply for production access ([Google's requirement](https://support.google.com/googleplay/android-developer/answer/14151465)).

Before you start:

- [ ] Open `https://porfolio-lime-ten.vercel.app/focus-lofi-room/privacy` and confirm it loads. It returned **404** on December 23, 2026. Play rejects a privacy policy link that does not load.
- [ ] The policy says what is true of this app: no account, no data collected or shared, tasks and settings stay on the device, contact `gtmauan@gmail.com`.

Create the app:

- [ ] **Create app**: name `Focus Lofi Room: Pomodoro`, default language English (United States), App, Free.

Store listing (**Main store listing**):

- [ ] Paste the English texts from `play-store-listing.md`, then add the Spanish translation.
- [ ] Upload `icon-512.png`, `feature-graphic-1024x500.png` and the phone screenshots from `store-assets/play/`.
- [ ] Store settings: category **Productivity**, tags, contact email `gtmauan@gmail.com`.

App content:

- [ ] Privacy policy: the URL above.
- [ ] App access: all functionality is available without restrictions.
- [ ] Ads: **No**.
- [ ] Content rating: fill in the questionnaire as a utility/productivity app. The app has no violence, sexual content, gambling, user-generated content or chat.
- [ ] Target audience: ages 13 and over. Choosing under-13 groups brings in the Families policy.
- [ ] Data safety: **No** data collected, **No** data shared. See the table in `play-store-listing.md`.
- [ ] Advertising ID: **No**.
- [ ] News, health, financial features, government: none.
- [ ] Foreground service permissions: declare **Media playback** (`FOREGROUND_SERVICE_MEDIA_PLAYBACK`) with the text in `play-store-listing.md` and a link to the video below.

Closed testing:

- [ ] **Test and release → Testing → Closed testing**: create or open a track, choose countries, and add an email list with at least 12 testers (15–20 leaves room for drop-outs).
- [ ] Create a release, upload `app-release.aab`, keep Play App Signing on, and send it for review.
- [ ] Share the opt-in link. Each tester must opt in, install from Play, and stay opted in for 14 days in a row.
- [ ] Collect feedback. The production application asks how testers used the app and what you changed.
- [ ] After 14 days with 12 or more testers: **Dashboard → Apply for production access**.

## 5. Foreground service demo video (Galaxy A16, 20–30 s)

Play asks for a video that shows the user starting playback and the app continuing in the background. Film the phone with a second device so the lock screen is captured. Set media volume to about half, and install the closed-test build (or the preview APK).

| Time | On screen |
| --- | --- |
| 0–3 s | Tap the Focus Lofi Room icon on the home screen. |
| 3–8 s | Tap **Mixer**, then play on **Warm Fuzz**. Music is audible. |
| 8–11 s | Close the sheet and tap **Start** on the timer. |
| 11–14 s | Swipe to the home screen. Music keeps playing. |
| 14–19 s | Pull down the notification shade, show the media notification, tap **Next**. The track changes. |
| 19–25 s | Press the side button to lock, then wake the screen. The controls are on the lock screen and music continues. |
| 25–28 s | Tap **Pause** on the lock screen. Music stops. |

Upload it to YouTube as **Unlisted** and paste the link into the declaration.

## Notes

- The Play build always has external tips off: the workflow forces `EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS=false`, blanks every tip variable, and fails if a configured tip value or the Binance Pay link appears in the JavaScript bundle, or if the QR image is inside the `.aab`. The web-only Binance link and QR are not part of native builds at all.
- The workflow only uploads a GitHub Actions artifact. It does not publish a release or talk to the Play API.
