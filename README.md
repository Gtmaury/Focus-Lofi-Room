# Focus Lofi Room

English-first 16-bit pixel-art lofi focus room for **Android** (Expo / EAS, Google Play ready) and **Web** (static export for Vercel). No login required.

## Features

- Swappable 16-bit pixel-art scenes with nearest-neighbor rendering
- Drift-free Pomodoro timer (`25/5`, `50/10`, custom `1–180` min)
- Four-track ambient mixer with master mute and local persistence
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

1. Drop a 16-bit asset into `assets/scenes/` (`png`, `gif`, `webp`, `apng`, or a bundled URI). Also copy the same file to `public/scenes/<scene-id>.webp` (or matching extension) so the static web export can serve `/scenes/...`.
2. Append one entry to `src/scenes/SceneManifest.ts`:

```ts
{
  id: "my-new-scene",
  name: "My New Scene",
  tagline: "Short description",
  tier: "free", // or "pro"
  assetType: "static-image", // or "animated-image"
  source: require("../../assets/scenes/my-new-scene.webp"),
  webAsset: "/scenes/my-new-scene.webp",
  accentColor: "#88AADD",
}
```

The scene picker reads `SceneManifest` directly, so no UI component changes are required.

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
| `EXPO_PUBLIC_TRACKS_MANIFEST_URL` | Optional remote `tracks.json` for the streaming lofi playlist |

## Android / EAS

Package ID: `com.gtmaury.focuslofiroom`

```bash
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform android --profile production
```

`preview` builds an APK with tips enabled. `production` builds an AAB with `EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS="false"` so Play submission stays policy-safe until Google Play Billing is wired.
