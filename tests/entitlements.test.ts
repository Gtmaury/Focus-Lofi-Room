import { describe, expect, it } from "vitest";

import { canUseScene, createEntitlementState, FreeEntitlementProvider, isSceneLocked } from "../src/domain/entitlements";
import type { SceneAsset } from "../src/domain/types";

const proScene: SceneAsset = {
  id: "legacy-pro-scene",
  name: "Legacy Pro Scene",
  tagline: "Pro",
  tier: "pro",
  assetType: "static-image",
  source: 1,
  accentColor: "#7BD88F",
  theme: {
    accent: "#7BD88F",
    accentBorder: "#7BD88F",
    accentFill: "rgba(123, 216, 143, 0.18)",
    glassTint: "rgba(16, 24, 18, 0.82)",
    onAccent: "#1A1311",
  },
};

describe("entitlement boundary", () => {
  it("keeps Pro scenes and features locked on the free tier", () => {
    expect(FreeEntitlementProvider.tier).toBe("free");
    expect(FreeEntitlementProvider.canAccess("pro_scenes")).toBe(false);
    expect(FreeEntitlementProvider.canAccess("focus_stats")).toBe(false);
    expect(FreeEntitlementProvider.canAccess("cloud_sync")).toBe(false);
    expect(canUseScene(FreeEntitlementProvider, proScene)).toBe(false);
    expect(isSceneLocked(FreeEntitlementProvider, proScene)).toBe(true);
  });

  it("unlocks Pro features when the tier is pro", () => {
    const pro = createEntitlementState("pro", "play-billing");
    expect(pro.canAccess("pro_scenes")).toBe(true);
    expect(canUseScene(pro, proScene)).toBe(true);
  });
});
