# Focus Lofi Room

English-first 16-bit pixel-art lofi focus room for **Android** (Expo / EAS, Google Play ready) and **Web** (static export for Vercel). No login required.

## Features

- Swappable 16-bit pixel-art scenes with nearest-neighbor rendering
- Drift-free Pomodoro timer (`25/5`, `50/10`, custom `1–180` min)
- Nine CC0 lo-fi tracks and a four-layer ambient mixer with master mute and local persistence
- Local daily task list
- Play-safe tip jar gated by `EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS`
- Free/Pro entitlement boundary ready for later Play Billing

## Setup

```bash
npm install
cp .env.example .env
npx expo start
```

## Scripts

```bash
npx tsc --noEmit
npx vitest run
npx expo config --type public
npx expo export --platform web
```

Web static output lands in `dist/` and can be deployed with the included `vercel.json`.

## Add a scene

1. Drop a 900×1600 (9:16) asset into `assets/scenes/mobile/<scene-id>.webp` and copy it to `public/scenes/mobile/<scene-id>.webp` so the static web export can serve it.
2. Add the id to `SCENE_IDS` and `SCENE_THEMES` (`src/scenes/sceneCatalog.ts`, `src/scenes/sceneThemes.ts`), then add its palette in `src/theme/scenePalettes.ts`.
3. Add the EN and ES name, short name, and tagline keys in `src/domain/i18n.ts`, map the id in `sceneLabel` / `sceneShortLabel` / `sceneTagline`, and give it an entry in `SCENE_MOTION` (`src/scenes/sceneMotion.ts`).
4. Add the bundled `require("../../assets/scenes/mobile/<scene-id>.webp")` to `MOBILE_SOURCES` in `src/scenes/SceneManifest.ts`.

The scene picker reads the catalog directly, so no UI component changes are required.

## Update the lofi playlist

1. Host MP3 tracks and a `tracks.json` manifest on Cloudflare R2 or Supabase Storage.
2. Set `EXPO_PUBLIC_TRACKS_MANIFEST_URL` to that manifest.
3. Keep `assets/audio/tracks.json` as the bundled fallback. Empty or unplayable URLs fall back to the built-in synth loop.

## Add or replace an audio track

1. Drop a seamless loop into `assets/audio/`.
2. Update the matching entry in `src/audio/AudioTrackManifest.ts` (`source`, `label`, `defaultVolume`).

The mixer UI is driven by that manifest.

## Environment variables

See `.env.example`.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS` | Show external tip links. Set to `"false"` in the EAS `production` profile. |
| `EXPO_PUBLIC_KOFI_URL` | Optional Ko-fi URL |
| `EXPO_PUBLIC_BMC_URL` | Optional Buy Me a Coffee URL |
| `EXPO_PUBLIC_SOL_TIP_ADDRESS` | Optional USDT-SOL tip address with one-click copy |
| `EXPO_PUBLIC_BINANCE_PAY_ID` | Optional Binance Pay ID with one-click copy |
| `EXPO_PUBLIC_BINANCE_WALLET_ADDRESS` | Optional Binance wallet address with one-click copy |
| `EXPO_PUBLIC_BINANCE_WALLET_NETWORK` | Network of that wallet address, shown next to it |
| `EXPO_PUBLIC_TRACKS_MANIFEST_URL` | Optional remote `tracks.json` for the streaming lofi playlist |

The **Buy me a coffee** button (top bar) and its panel exist only on web (mobile and desktop) and only when at least one destination is set. Binance Pay is built in: the Binance Pay link lives in `src/tips/binanceReceive.web.ts` and its QR in `public/binance-pay-qr.png`, so the web build shows it unless `EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS=false`. Native builds contain neither. `EXPO_PUBLIC_*` values are baked into the bundle at build time, so treat them as public.

## Android / EAS

Package ID: `com.gtmaury.focuslofiroom`

```bash
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform android --profile production
```

`preview` builds an APK with tips enabled. `production` builds an AAB with `EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS="false"` so Play submission stays policy-safe until Google Play Billing is wired.

## Google Play release

The **Android Play AAB** workflow builds a signed universal `.aab` with external tips forced off. See [docs/play-release-guide.md](docs/play-release-guide.md) and [docs/play-store-listing.md](docs/play-store-listing.md); store artwork lives in [store-assets/play](store-assets/play/README.md).

## Android preview APK and Appetize.io

Every push to `main` or `cursor/focus-lofi-room-mvp-d6d9`, and any manual run of **Android preview APK**, builds a standalone installable APK in GitHub Actions. No `EXPO_TOKEN` is required.

1. Download the rolling pre-release APK directly: [focus-lofi-room-android-preview.apk](https://github.com/Gtmaury/Focus-Lofi-Room/releases/download/android-preview/focus-lofi-room-android-preview.apk). This link always points at the latest successful preview build and does not require a GitHub login or unzip step.
2. Or open the repository **Actions** tab, select the latest **Android preview APK** run, and download the `focus-lofi-room-android-preview` artifact.
3. Install that APK on a device such as a Samsung Galaxy A16. The release build bundles the JavaScript, so Metro does not need to be running.

To auto-update an Appetize.io preview after each successful APK build, do this once:

1. In Appetize, open **Organization → API Token** and copy the token.
2. In GitHub, open **Settings → Secrets and variables → Actions**.
3. Add a repository secret named `APPETIZE_API_TOKEN`.
4. Optional: after the first upload, copy the app `publicKey` and add a repository variable named `APPETIZE_PUBLIC_KEY` so later builds update that same Appetize app.

If `APPETIZE_API_TOKEN` is unset, the APK artifact still uploads and the Appetize step is skipped. When the token is set, the workflow summary includes the preview link `https://appetize.io/app/<publicKey>`.

The preview APK is built for `arm64-v8a` only so it stays under 50 MB. After a successful build, CI can also upsert that APK to the public Supabase Storage bucket `focus-lofi-releases`.

Permanent public download URL:

`https://lrpsifbgtszhohqokkfu.supabase.co/storage/v1/object/public/focus-lofi-releases/focus-lofi-room-android-preview.apk`

To enable that upload, add a repository secret named `SUPABASE_SERVICE_ROLE_KEY` in **Settings → Secrets and variables → Actions**. Optionally add `SUPABASE_URL` if the project URL differs from `https://lrpsifbgtszhohqokkfu.supabase.co`. If `SUPABASE_SERVICE_ROLE_KEY` is unset, the GitHub artifact and rolling pre-release still publish, and the workflow notes that the Supabase upload was skipped.
