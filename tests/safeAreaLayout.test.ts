import { describe, expect, it } from "vitest";

import {
  computeOverlayLayout,
  DOCK_HEIGHT,
  planSheet,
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

describe("sheet and Pomodoro card never overlap", () => {
  const phones = [
    { platform: "android", width: 360, height: 780, insets: { top: 32, right: 0, bottom: 48, left: 0 } },
    { platform: "android", width: 412, height: 915, insets: zeroInsets },
    { platform: "web", width: 360, height: 780, insets: zeroInsets },
    { platform: "web", width: 412, height: 915, insets: zeroInsets },
  ];

  it.each(phones)("collapses the timer and bounds the sheet below the pill at $platform $width x $height", (phone) => {
    const layout = computeOverlayLayout(phone);
    const pillHeight = 72;
    const plan = planSheet(layout, phone, 460, pillHeight);
    expect(plan.collapseTimer).toBe(true);
    const sheetTop = phone.height - plan.bottom - plan.maxHeight;
    expect(sheetTop - (layout.pomodoroTop + pillHeight)).toBeGreaterThanOrEqual(12);
    expect(plan.maxHeight).toBeGreaterThan(300);
  });

  it.each([380, 460])("puts a %i wide sheet beside the card on desktop", (width) => {
    const screen = { width: 1280, height: 800 };
    const plan = planSheet(computeOverlayLayout({ platform: "web", ...screen, insets: zeroInsets }), screen, width);
    expect(plan.collapseTimer).toBe(false);
    expect(plan.left).toBeGreaterThanOrEqual(20 + 420 + 8);
    expect(plan.left + plan.width).toBeLessThanOrEqual(1280);
  });

  it("collapses instead when a wide window has no room beside the card", () => {
    const screen = { width: 800, height: 700 };
    const plan = planSheet(computeOverlayLayout({ platform: "web", ...screen, insets: zeroInsets }), screen, 460);
    expect(plan.collapseTimer).toBe(true);
  });
});
