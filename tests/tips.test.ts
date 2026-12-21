import { describe, expect, it } from "vitest";

import { resolveTipConfig, shouldShowTipButton, visibleTipOptions } from "../src/domain/tips";

describe("Play-safe tip jar gating", () => {
  it("shows only configured options when tips are enabled", () => {
    const config = resolveTipConfig({
      EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS: "true",
      EXPO_PUBLIC_KOFI_URL: "https://ko-fi.com/example",
      EXPO_PUBLIC_BMC_URL: "https://buymeacoffee.com/example",
    });
    expect(config.enabled).toBe(true);
    expect(visibleTipOptions(config)).toEqual(["kofi", "bmc"]);
    expect(config.solAddress).toBeUndefined();
    expect(shouldShowTipButton(config)).toBe(true);
  });

  it("hides external tips when the production flag is false", () => {
    const config = resolveTipConfig({
      EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS: "false",
      EXPO_PUBLIC_KOFI_URL: "https://ko-fi.com/example",
      EXPO_PUBLIC_SOL_TIP_ADDRESS: "SoL11111111111111111111111111111111111111112",
    });
    expect(config.enabled).toBe(false);
    expect(visibleTipOptions(config)).toEqual([]);
    expect(shouldShowTipButton(config)).toBe(false);
  });
});
