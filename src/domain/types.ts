import type { SceneTheme } from "@/theme/scenePalettes";

export type AccessTier = "free" | "pro";
export type SceneMediaType = "image" | "video";

export interface SceneAsset {
  id: string;
  name: string;
  tagline: string;
  tier: AccessTier;
  assetType: "animated-image" | "static-image" | "procedural";
  source: number | string; // local require() asset or bundled URI
  webAsset?: string; // static web URL served from public/, e.g. /scenes/id.webp
  mobileSource?: number; // portrait 9:16 asset bundled for native
  mobileWebAsset?: string; // portrait 9:16 URL served on web
  accentColor: string; // hex accent for subtle HUD tint
  theme: SceneTheme;
  mediaType?: SceneMediaType; // defaults to image for bundled stills
  videoUrl?: string; // remote or static MP4/WebM; omitted from the APK when hosted remotely
  videoSource?: number; // optional bundled looping clip for native playback
  posterImage?: number | string; // instant first frame and offline fallback
  cropScale?: number; // cover scale that trims corner watermarks
}

export type AudioTrackId = "lofi" | "rain" | "fireplace" | "vinyl" | "cafe";

export interface AudioTrack {
  id: AudioTrackId;
  label: string;
  source: number | string;
  defaultVolume: number; // 0.0 - 1.0
  loop: true;
}

export interface MixerState {
  masterMuted: boolean;
  tracks: Record<AudioTrackId, { enabled: boolean; volume: number }>;
}

export type TimerPhase = "focus" | "break";
export type TimerMode = "focus" | "short" | "long";
export type TimerPreset = "25/5" | "15/3" | "50/10" | "custom";
export type TimerStatus = "idle" | "running" | "paused";

export interface TimerState {
  phase: TimerPhase;
  preset: TimerPreset;
  focusMinutes: number;
  breakMinutes: number;
  status: TimerStatus;
  targetEndTimestamp: number | null; // epoch ms when running
  remainingMs: number;
  completedFocusSessions: number;
}

export interface DailyTask {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

export type ProFeature = "pro_scenes" | "focus_stats" | "cloud_sync";

export interface EntitlementState {
  tier: AccessTier;
  source: "local-default" | "play-billing";
  canAccess: (feature: ProFeature) => boolean;
}

export interface TipConfig {
  enabled: boolean; // driven by EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS
  kofiUrl?: string;
  bmcUrl?: string;
  solAddress?: string;
  binancePayId?: string;
  binanceWalletAddress?: string;
  binanceWalletNetwork?: string;
  binanceReceive?: BinanceReceive;
}

/** A Binance Pay "Receive" link and the QR image that encodes it. */
export interface BinanceReceive {
  link: string;
  qr: string;
}

export type TipOption = "kofi" | "bmc" | "sol" | "binanceLink" | "binancePay" | "binanceWallet";

export const AUDIO_TRACK_IDS: AudioTrackId[] = ["lofi", "rain", "fireplace", "vinyl", "cafe"];
