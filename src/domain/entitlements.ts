import type { AccessTier, EntitlementState, ProFeature, SceneAsset } from "./types";

const FREE_FEATURES: Record<ProFeature, boolean> = {
  pro_scenes: false,
  focus_stats: false,
  cloud_sync: false,
};

const PRO_FEATURES: Record<ProFeature, boolean> = {
  pro_scenes: true,
  focus_stats: true,
  cloud_sync: true,
};

export function createEntitlementState(
  tier: AccessTier = "free",
  source: EntitlementState["source"] = "local-default",
): EntitlementState {
  const table = tier === "pro" ? PRO_FEATURES : FREE_FEATURES;
  return {
    tier,
    source,
    canAccess: (feature: ProFeature) => table[feature],
  };
}

export const FreeEntitlementProvider: EntitlementState = createEntitlementState("free", "local-default");

export function canUseScene(entitlements: EntitlementState, scene: SceneAsset): boolean {
  if (scene.tier === "free") return true;
  return entitlements.canAccess("pro_scenes");
}

export function visibleScenes(entitlements: EntitlementState, scenes: SceneAsset[]): SceneAsset[] {
  return scenes.filter((scene) => scene.tier === "free" || entitlements.canAccess("pro_scenes") || scene.tier === "pro");
}

export function isSceneLocked(entitlements: EntitlementState, scene: SceneAsset): boolean {
  return !canUseScene(entitlements, scene);
}
