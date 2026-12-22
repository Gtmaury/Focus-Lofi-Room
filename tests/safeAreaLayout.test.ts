import { describe, expect, it } from "vitest";

import {
  computeOverlayLayout,
  DOCK_HEIGHT,
  resolveBottomInset,
  resolveTopInset,
} from "../src/domain/safeAreaLayout";

const zeroInsets = { top: 0, right: 0, bottom: 0, left: 0 };

describe("safe-area overlay layout", () => {
  it("falls back to the Android status bar and 3-button nav floors when insets report 0", () => {
    expect(resolveTopInset("android", 0, 32)).toBe(32);
    expect(resolveTopInset("android", 0, null)).toBe(28);
    expect(resolveBottomInset("android", 0)).toBe(48);

    const layout = computeOverlayLayout({
      platform: "android",
      width: 412,
      height: 915,
      insets: zeroInsets,
      statusBarHeight: null,
    });

    expect(layout.topBarTop).toBe(28 + 8);
    expect(layout.pomodoroTop).toBe(layout.topBarBottom + 12);
    expect(layout.dockBottom).toBe(48 + 12);
    expect(layout.popoverBottom).toBe(layout.dockBottom + DOCK_HEIGHT + 12);
    expect(layout.nowFocusingBottom).toBe(layout.popoverBottom);
    expect(layout.popoverMaxHeight).toBeGreaterThan(120);
    expect(layout.topBarTop + layout.popoverMaxHeight + layout.popoverBottom).toBeLessThanOrEqual(915);
  });

  it("uses reported Android insets and keeps web/iOS top spacing at least 12", () => {
    expect(resolveTopInset("android", 36, 24)).toBe(36);
    expect(resolveBottomInset("android", 24)).toBe(24);
    expect(resolveTopInset("web", 0)).toBe(12);
    expect(resolveTopInset("ios", 8)).toBe(12);

    const layout = computeOverlayLayout({
      platform: "android",
      width: 390,
      height: 844,
      insets: { top: 36, right: 0, bottom: 48, left: 0 },
    });
    expect(layout.topBarTop).toBe(44);
    expect(layout.dockBottom).toBe(60);
    expect(layout.pomodoroTop).toBe(layout.topBarBottom + 12);
  });

  it("preserves the desktop web overlay anchors", () => {
    const layout = computeOverlayLayout({
      platform: "web",
      width: 1280,
      height: 800,
      insets: zeroInsets,
    });
    expect(layout.preserveDesktopWeb).toBe(true);
    expect(layout.topBarTop).toBe(16);
    expect(layout.topBarLeft).toBe(20);
    expect(layout.pomodoroTop).toBe(64);
    expect(layout.dockBottom).toBe(20);
    expect(layout.popoverBottom).toBe(Math.max(76, 20 + DOCK_HEIGHT + 12));
    expect(layout.nowFocusingBottom).toBe(20);
  });
});
