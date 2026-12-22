import type { SceneAsset } from "@/domain/types";

export type SceneMediaType = "image" | "video";

export type ScenePlayback =
  | { kind: "image"; poster: SceneAsset["source"] }
  | { kind: "video"; poster: SceneAsset["source"]; videoUrl?: string; videoSource?: number; cropScale: number };

export function sceneMediaType(scene: Pick<SceneAsset, "mediaType">): SceneMediaType {
  return scene.mediaType === "video" ? "video" : "image";
}

export function scenePoster(scene: SceneAsset): SceneAsset["source"] {
  return scene.posterImage ?? scene.source;
}

export function resolveScenePlayback(
  scene: SceneAsset,
  options: { online?: boolean; failed?: boolean } = {},
): ScenePlayback {
  const poster = scenePoster(scene);
  if (sceneMediaType(scene) !== "video" || options.failed || options.online === false) {
    return { kind: "image", poster };
  }
  const videoUrl = scene.videoUrl?.trim() || undefined;
  const videoSource = typeof scene.videoSource === "number" ? scene.videoSource : undefined;
  if (!videoUrl && videoSource == null) {
    return { kind: "image", poster };
  }
  return {
    kind: "video",
    poster,
    videoUrl,
    videoSource,
    cropScale: scene.cropScale && scene.cropScale > 0 ? scene.cropScale : 1,
  };
}
