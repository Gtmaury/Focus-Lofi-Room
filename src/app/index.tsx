import { useEffect, useMemo, useState } from "react";
import { Linking, Platform, Pressable, StatusBar, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MixerSheet } from "@/components/MixerSheet";
import { PomodoroCard } from "@/components/PomodoroCard";
import { ScenesSheet } from "@/components/ScenesSheet";
import { SceneStage } from "@/components/SceneStage";
import { StitchDock } from "@/components/StitchDock";
import { TasksSheet } from "@/components/TasksSheet";
import { TopBar } from "@/components/TopBar";
import { firstIncompleteTask, toggleDockPopover, type DockPopover } from "@/domain/ui";
import { sceneLabel } from "@/domain/i18n";
import { shouldShowTipButton, visibleTipOptions } from "@/domain/tips";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import {
  computeOverlayLayout,
  DESKTOP_CARD_WIDTH,
  planSheet,
  TIMER_PILL_HEIGHT,
} from "@/domain/safeAreaLayout";
import { glassSurface } from "@/theme/glass";
import { resolveSceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";
import * as Clipboard from "expo-clipboard";

const FIXED = "absolute" as const;

export default function FocusRoomScreen() {
  const room = useFocusRoom();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState(false);
  const [topBarHeight, setTopBarHeight] = useState(44);
  const [dockHeight, setDockHeight] = useState(74);
  const [layoutReady, setLayoutReady] = useState(Platform.OS !== "web");
  const [popover, setPopover] = useState<DockPopover | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [timerCollapsed, setTimerCollapsed] = useState(false);
  const [pillHeight, setPillHeight] = useState(TIMER_PILL_HEIGHT);
  const [focusDismissedId, setFocusDismissedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMobile(width < 768);
    setLayoutReady(true);
  }, [width]);

  const layout = computeOverlayLayout({
    platform: Platform.OS,
    width: layoutReady ? width : 1280,
    height: layoutReady ? height : 800,
    insets,
    statusBarHeight: StatusBar.currentHeight,
    topBarHeight,
    dockHeight,
  });

  const reducedMotion = useReducedMotion();
  const theme = resolveSceneTheme(room.scene.theme);
  const glass = useMemo(() => glassSurface(theme), [theme]);
  const incomplete = firstIncompleteTask(room.tasks);
  const showNowFocusing = Boolean(incomplete && incomplete.id !== focusDismissedId && !popover);
  const tipOptions = visibleTipOptions(room.tipConfig);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPopover(null);
        setSupportOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const sideInset = mobile ? 16 : 20;
  const sheet = popover
    ? planSheet(
        layout,
        { width: layoutReady ? width : 1280, height: layoutReady ? height : 800 },
        popover === "scenes" ? 460 : 380,
        pillHeight,
      )
    : null;
  // Derived, so closing the sheet brings back whatever the user had.
  const showPill = timerCollapsed || Boolean(sheet?.collapseTimer);

  return (
    <View testID="focus-room" style={{ flex: 1, backgroundColor: "#120d0a", overflow: "hidden" }}>
      <SceneStage scene={room.scene} reducedMotion={reducedMotion} />

      {popover || supportOpen ? (
        <Pressable
          testID="overlay-dismiss"
          onPress={() => {
            setPopover(null);
            setSupportOpen(false);
          }}
          style={{ position: FIXED, top: 0, right: 0, bottom: 0, left: 0, zIndex: 20, backgroundColor: "rgba(8, 5, 4, 0.42)" }}
        />
      ) : null}

      <View
        style={{
          position: FIXED,
          top: layout.topBarTop,
          left: sideInset,
          right: sideInset,
          zIndex: 30,
        }}
      >
        <TopBar
          theme={theme}
          title={room.t("wordmark")}
          sceneName={sceneLabel(room.locale, room.scene.id)}
          locale={room.locale}
          mobile={mobile}
          onToggleLocale={() => room.setLocale(room.locale === "en" ? "es" : "en")}
          onLayout={setTopBarHeight}
        />
      </View>

      <View
        testID="pomodoro-card"
        onLayout={(event) => {
          if (showPill) setPillHeight(event.nativeEvent.layout.height);
        }}
        style={{
          position: FIXED,
          top: layout.pomodoroTop,
          left: sideInset,
          right: sideInset,
          maxWidth: mobile ? undefined : DESKTOP_CARD_WIDTH,
          alignSelf: mobile ? undefined : "flex-start",
          zIndex: 30,
        }}
      >
        <PomodoroCard
          theme={theme}
          mobile={mobile}
          collapsed={showPill}
          onCollapse={() => setTimerCollapsed(true)}
          onExpand={() => {
            // Expanding over an open sheet would overlap it, so the sheet closes first.
            if (sheet?.collapseTimer) setPopover(null);
            setTimerCollapsed(false);
          }}
        />
      </View>

      {showNowFocusing && incomplete ? (
        <View
          testID="now-focusing"
          style={[
            glass,
            {
              position: FIXED,
              left: sideInset,
              bottom: layout.nowFocusingBottom,
              maxWidth: 250,
              padding: 12,
              zIndex: 30,
            },
          ]}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 10, letterSpacing: 1 }}>{room.t("nowFocusing")}</Text>
            <Pressable
              testID="now-focusing-dismiss"
              onPress={() => setFocusDismissedId(incomplete.id)}
              style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ color: COZY_DOCK_THEME.textMuted }}>×</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
            <Pressable
              testID={`task-toggle-${incomplete.id}`}
              onPress={() => room.toggleDailyTask(incomplete.id)}
              style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
            >
              <View style={{ width: 18, height: 18, borderRadius: 6, borderWidth: 1.5, borderColor: COZY_DOCK_THEME.borderBronze }} />
            </Pressable>
            <Text style={{ color: COZY_DOCK_THEME.textPrimary, flex: 1, fontSize: 12 }}>{incomplete.text}</Text>
          </View>
        </View>
      ) : null}

      <View
        style={{
          position: FIXED,
          bottom: layout.dockBottom,
          left: sideInset,
          right: sideInset,
          maxWidth: mobile ? undefined : 480,
          alignSelf: mobile ? undefined : "center",
          zIndex: 40,
        }}
      >
        <StitchDock
          theme={theme}
          active={popover}
          muted={room.mixer.masterMuted}
          muteLabel={room.t("dockMute")}
          badge={room.tasks.filter((task) => !task.completed).length || undefined}
          tabs={[
            { id: "scenes", icon: "images-outline", label: room.t("scenes") },
            { id: "mixer", icon: "options-outline", label: room.t("dockMixer") },
            { id: "tasks", icon: "checkbox-outline", label: room.t("tasks") },
          ]}
          onTab={(id) => setPopover((current) => toggleDockPopover(current, id))}
          onToggleMute={room.toggleMute}
          onLayout={setDockHeight}
        />
      </View>

      {popover && sheet ? (
        <View testID="sheet-anchor" style={{ position: FIXED, bottom: sheet.bottom, left: sheet.left, width: sheet.width, zIndex: 35 }}>
          {popover === "scenes" ? (
            <ScenesSheet theme={theme} maxHeight={sheet.maxHeight} onClose={() => setPopover(null)} />
          ) : popover === "mixer" ? (
            <MixerSheet theme={theme} maxHeight={sheet.maxHeight} onClose={() => setPopover(null)} />
          ) : (
            <TasksSheet theme={theme} maxHeight={sheet.maxHeight} onClose={() => setPopover(null)} />
          )}
        </View>
      ) : null}

      {Platform.OS === "web" && !mobile && shouldShowTipButton(room.tipConfig) ? (
        <Pressable
          testID="tip-button"
          accessibilityLabel={room.t("support")}
          onPress={() => {
            setPopover(null);
            setSupportOpen(true);
          }}
          style={[glass, { position: FIXED, right: 20, bottom: layout.dockBottom + 8, zIndex: 40, height: 44, paddingHorizontal: 14, justifyContent: "center" }]}
        >
          <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 12 }}>♥ {room.t("support")}</Text>
        </Pressable>
      ) : null}

      {supportOpen ? (
        <View
          testID="tip-modal"
          style={[
            glass,
            {
              position: FIXED,
              left: mobile ? 16 : "50%",
              right: mobile ? 16 : undefined,
              top: Math.max(layout.topBarBottom + 12, Math.round(height * 0.3)),
              width: mobile ? undefined : 340,
              transform: mobile ? undefined : [{ translateX: -170 }],
              zIndex: 50,
              padding: 16,
            },
          ]}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700" }}>{room.t("supportTitle")}</Text>
            <Pressable
              testID="tip-close"
              accessibilityLabel={room.t("close")}
              onPress={() => setSupportOpen(false)}
              style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 20 }}>×</Text>
            </Pressable>
          </View>
          <Text style={{ color: COZY_DOCK_THEME.textMuted, marginTop: 6, marginBottom: 12 }}>{room.t("supportBody")}</Text>
          {tipOptions.includes("kofi") && room.tipConfig.kofiUrl ? (
            <Pressable
              testID="tip-kofi"
              onPress={() => Linking.openURL(room.tipConfig.kofiUrl!)}
              style={[tipButton, { backgroundColor: theme.accent, marginBottom: 8 }]}
            >
              <Text style={{ color: theme.onAccent, fontWeight: "700" }}>{room.t("kofi")}</Text>
            </Pressable>
          ) : null}
          {tipOptions.includes("bmc") && room.tipConfig.bmcUrl ? (
            <Pressable
              testID="tip-bmc"
              onPress={() => Linking.openURL(room.tipConfig.bmcUrl!)}
              style={[tipButton, { backgroundColor: theme.accent, marginBottom: 8 }]}
            >
              <Text style={{ color: theme.onAccent, fontWeight: "700" }}>{room.t("bmc")}</Text>
            </Pressable>
          ) : null}
          {tipOptions.includes("sol") && room.tipConfig.solAddress ? (
            <Pressable
              testID="tip-sol-copy"
              onPress={async () => {
                await Clipboard.setStringAsync(room.tipConfig.solAddress!);
                setCopied(true);
              }}
              style={[tipButton, { backgroundColor: theme.accent }]}
            >
              <Text style={{ color: theme.onAccent, fontWeight: "700" }}>
                {copied ? room.t("copiedSol") : room.t("copySol")}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const tipButton = {
  minHeight: 44,
  borderRadius: 999,
  alignItems: "center" as const,
  justifyContent: "center" as const,
};
