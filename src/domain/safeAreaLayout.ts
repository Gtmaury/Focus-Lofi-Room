export const TOP_BAR_HEIGHT = 44;
export const DOCK_HEIGHT = 74;
export const OVERLAY_GAP = 12;
export const DESKTOP_WEB_MIN_WIDTH = 768;

export type SafeAreaInsets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type OverlayLayoutInput = {
  platform: string;
  width: number;
  height: number;
  insets: SafeAreaInsets;
  statusBarHeight?: number | null;
  topBarHeight?: number;
  dockHeight?: number;
};

export type OverlayLayout = {
  topBarTop: number;
  topBarLeft: number;
  topBarRight: number;
  topBarBottom: number;
  pomodoroTop: number;
  dockBottom: number;
  dockHeight: number;
  popoverBottom: number;
  popoverMaxHeight: number;
  nowFocusingBottom: number;
  preserveDesktopWeb: boolean;
};

export function resolveTopInset(
  platform: string,
  insetsTop: number,
  statusBarHeight?: number | null,
): number {
  if (platform === "android") {
    const fallback = insetsTop === 0 ? (statusBarHeight ?? 28) : 0;
    return Math.max(insetsTop, fallback);
  }
  return Math.max(insetsTop, 12);
}

export function resolveBottomInset(platform: string, insetsBottom: number): number {
  if (platform === "android" && insetsBottom === 0) return 48;
  return Math.max(insetsBottom, 0);
}

export function computeOverlayLayout(input: OverlayLayoutInput): OverlayLayout {
  const topBarHeight = input.topBarHeight ?? TOP_BAR_HEIGHT;
  const dockHeight = input.dockHeight ?? DOCK_HEIGHT;
  const preserveDesktopWeb = input.platform === "web" && input.width >= DESKTOP_WEB_MIN_WIDTH;

  if (preserveDesktopWeb) {
    const topBarTop = 16;
    const topBarBottom = topBarTop + topBarHeight;
    return {
      topBarTop,
      topBarLeft: 20,
      topBarRight: 20,
      topBarBottom,
      pomodoroTop: 64,
      dockBottom: 20,
      dockHeight,
      popoverBottom: Math.max(76, 20 + dockHeight + 12),
      popoverMaxHeight: Math.max(160, input.height - 76 - topBarBottom - OVERLAY_GAP),
      nowFocusingBottom: 20,
      preserveDesktopWeb: true,
    };
  }

  const topInset = resolveTopInset(input.platform, input.insets.top, input.statusBarHeight);
  const bottomInset = resolveBottomInset(input.platform, input.insets.bottom);
  const topBarTop = topInset + 8;
  const topBarBottom = topBarTop + topBarHeight;
  const dockBottom = bottomInset + OVERLAY_GAP;
  const popoverBottom = dockBottom + dockHeight + OVERLAY_GAP;
  const bandTop = topBarBottom + OVERLAY_GAP;
  const popoverMaxHeight = Math.max(120, input.height - popoverBottom - bandTop);

  return {
    topBarTop,
    topBarLeft: Math.max(input.insets.left, 12),
    topBarRight: Math.max(input.insets.right, 12),
    topBarBottom,
    pomodoroTop: topBarBottom + OVERLAY_GAP,
    dockBottom,
    dockHeight,
    popoverBottom,
    popoverMaxHeight,
    nowFocusingBottom: popoverBottom,
    preserveDesktopWeb: false,
  };
}
