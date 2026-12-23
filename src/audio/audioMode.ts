/**
 * Android only attaches notification and lock-screen controls to an app that holds non-mixing
 * audio focus. Focus is requested once for the whole app, so our own players still play together.
 */
export const AUDIO_MODE = {
  playsInSilentMode: true,
  shouldPlayInBackground: true,
  interruptionMode: "doNotMix",
} as const;
