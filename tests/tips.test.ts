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

  it("lists trimmed Binance options and ignores blank values", () => {
    const config = resolveTipConfig({
      EXPO_PUBLIC_BINANCE_PAY_ID: "  test-pay-id  ",
      EXPO_PUBLIC_BINANCE_WALLET_ADDRESS: "test-wallet",
      EXPO_PUBLIC_BINANCE_WALLET_NETWORK: "TEST",
      EXPO_PUBLIC_BMC_URL: "   ",
    });
    expect(config.binancePayId).toBe("test-pay-id");
    expect(config.binanceWalletNetwork).toBe("TEST");
    expect(visibleTipOptions(config)).toEqual(["binancePay", "binanceWallet"]);
    expect(shouldShowTipButton(config)).toBe(true);
  });

  it("shows no button for a network label without a destination", () => {
    const config = resolveTipConfig({ EXPO_PUBLIC_BINANCE_WALLET_NETWORK: "TEST", EXPO_PUBLIC_BINANCE_PAY_ID: "" });
    expect(config.enabled).toBe(true);
    expect(shouldShowTipButton(config)).toBe(false);
  });

  it("offers the Binance receive link only while tips are enabled", () => {
    const receive = { link: "https://example.com/pay", qr: "/qr.png" };
    const on = resolveTipConfig({}, receive);
    expect(visibleTipOptions(on)).toEqual(["binanceLink"]);
    expect(on.bmcUrl).toBeUndefined();
    const off = resolveTipConfig({ EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS: "false" }, receive);
    expect(off).toEqual({ enabled: false });
  });

  it("keeps the Binance link and QR out of native bundles", async () => {
    expect((await import("../src/tips/binanceReceive")).BINANCE_RECEIVE).toBeUndefined();
    expect((await import("../src/tips/binanceReceive.web")).BINANCE_RECEIVE?.link).toBe("https://app.binance.com/uni-qr/4fRfhFay");
  });

  it("hides external tips when the production flag is false", () => {
    const config = resolveTipConfig({
      EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS: "false",
      EXPO_PUBLIC_KOFI_URL: "https://ko-fi.com/example",
      EXPO_PUBLIC_SOL_TIP_ADDRESS: "SoL11111111111111111111111111111111111111112",
      EXPO_PUBLIC_BINANCE_PAY_ID: "test-pay-id",
    });
    expect(config.enabled).toBe(false);
    expect(visibleTipOptions(config)).toEqual([]);
    expect(shouldShowTipButton(config)).toBe(false);
  });
});
