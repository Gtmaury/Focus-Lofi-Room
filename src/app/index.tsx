import { useEffect, useMemo, useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CozySlider } from "@/components/CozySlider";
import { SceneStage } from "@/components/SceneStage";
import { AudioTrackManifest } from "@/audio/AudioTrackManifest";
import { sceneLabel, trackLabel } from "@/domain/i18n";
import { firstIncompleteTask, toggleDockPopover, type DockPopover } from "@/domain/ui";
import { formatTimerDisplay } from "@/domain/timer";
import { isSceneLocked } from "@/domain/entitlements";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { shouldShowTipButton, visibleTipOptions } from "@/domain/tips";
import { computeOverlayLayout } from "@/domain/safeAreaLayout";
import { COZY_DOCK_THEME } from "@/theme/tokens";
import { resolveSceneTheme, type SceneTheme } from "@/theme/scenePalettes";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";

const FIXED = "absolute" as const;

export default function FocusRoomScreen() {
  const room = useFocusRoom();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState(false);
  const [compactTopBar, setCompactTopBar] = useState(false);
  const [topBarHeight, setTopBarHeight] = useState(44);
  const [dockHeight, setDockHeight] = useState(74);
  const [layoutReady, setLayoutReady] = useState(Platform.OS !== "web");

  useEffect(() => {
    setMobile(width < 768);
    setCompactTopBar(width < 640);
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
  const [popover, setPopover] = useState<DockPopover | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [timerCollapsed, setTimerCollapsed] = useState(false);
  const [focusDismissedId, setFocusDismissedId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [customFocus, setCustomFocus] = useState(String(room.timer.focusMinutes));
  const [customBreak, setCustomBreak] = useState(String(room.timer.breakMinutes));
  const [copied, setCopied] = useState(false);

  const incomplete = firstIncompleteTask(room.tasks);
  const showNowFocusing = Boolean(incomplete && incomplete.id !== focusDismissedId && !(mobile && popover));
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

  const glass = useMemo(
    () => ({
      backgroundColor: theme.glassTint,
      borderWidth: 1,
      borderColor: COZY_DOCK_THEME.borderBronze,
      borderRadius: 24,
      ...(Platform.OS === "web"
        ? ({ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" } as object)
        : null),
    }),
    [theme.glassTint],
  );

  function closeOverlays() {
    setPopover(null);
    setSupportOpen(false);
  }

  return (
    <View testID="focus-room" style={{ flex: 1, backgroundColor: "#120d0a", overflow: "hidden" }}>
      <SceneStage scene={room.scene} crt={room.display.crt} scanlines={room.display.scanlines} reducedMotion={reducedMotion} />

      {(popover || supportOpen) && (
        <Pressable
          testID="overlay-dismiss"
          onPress={closeOverlays}
          style={{ position: FIXED, top: 0, right: 0, bottom: 0, left: 0, zIndex: 20 }}
        />
      )}

      {Platform.OS === "android" ? (
        <View
          pointerEvents="none"
          style={{
            position: FIXED,
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.max(insets.bottom, 48),
            backgroundColor: "#1B1512",
            zIndex: 10,
          }}
        />
      ) : null}

      <View
        testID="top-bar"
        onLayout={(event) => setTopBarHeight(event.nativeEvent.layout.height)}
        style={{
          position: FIXED,
          top: layout.topBarTop,
          left: mobile ? Math.max(layout.topBarLeft, 16) : layout.topBarLeft,
          right: mobile ? Math.max(layout.topBarRight, 16) : layout.topBarRight,
          zIndex: 30,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: compactTopBar ? 6 : 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 8,
              backgroundColor: theme.accent,
              shadowColor: theme.accent,
              shadowOpacity: 0.9,
              shadowRadius: 6,
            }}
          />
          <Text
            testID="wordmark"
            numberOfLines={1}
            style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", letterSpacing: 1.5, fontSize: 14, flexShrink: 0 }}
          >
            {room.t("wordmark")}
          </Text>
          {mobile ? (
            <Text testID="active-scene-name" style={{ width: 0, height: 0, opacity: 0 }}>
              {sceneLabel(room.locale, room.scene.id)}
            </Text>
          ) : (
            <Text testID="active-scene-name" numberOfLines={1} style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 12 }}>
              {sceneLabel(room.locale, room.scene.id)}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <Pressable
            testID="locale-toggle"
            accessibilityLabel={room.locale === "en" ? "ES" : "EN"}
            onPress={() => room.setLocale(room.locale === "en" ? "es" : "en")}
            style={[glass, { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" }]}
          >
            <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", fontSize: 12 }}>
              {room.locale.toUpperCase()}
            </Text>
          </Pressable>
          <IconToggle
            testID="crt-toggle"
            accessibilityLabel={room.t("crt")}
            active={room.display.crt}
            onPress={room.toggleCrtPref}
            icon="tv-outline"
            theme={theme}
          />
          <IconToggle
            testID="scanlines-toggle"
            accessibilityLabel={room.t("scanlines")}
            active={room.display.scanlines}
            onPress={room.toggleScanlinesPref}
            icon="scanlines"
            theme={theme}
          />
          {Platform.OS === "web" && !mobile && shouldShowTipButton(room.tipConfig) ? (
            <Pressable
              testID="tip-button"
              accessibilityLabel={room.t("support")}
              onPress={() => {
                setPopover(null);
                setSupportOpen(true);
              }}
              style={[glass, pillStyle, { minHeight: 44, justifyContent: "center" }]}
            >
              <Text style={pillText}>♥ {room.t("support")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View
        testID="pomodoro-card"
        style={{
          position: FIXED,
          top: layout.pomodoroTop,
          left: mobile ? 16 : 20,
          right: mobile ? 16 : undefined,
          width: mobile ? undefined : 370,
          zIndex: 30,
        }}
      >
        {timerCollapsed ? (
          <View testID="pomodoro-collapsed" style={[glass, { flexDirection: "row", alignItems: "center", padding: 12, gap: 10, borderRadius: 24 }]}>
            <Text testID="timer-display" style={[timerDigits, { fontSize: 28, flex: 1 }]}>
              {formatTimerDisplay(room.displayMs)}
            </Text>
            <Pressable
              testID={room.timer.status === "running" ? "timer-pause" : "timer-start"}
              onPress={room.timer.status === "running" ? room.pause : room.start}
              style={[primaryBtn, { width: 50, height: 50, backgroundColor: theme.accent }]}
            >
              <Ionicons name={room.timer.status === "running" ? "pause" : "play"} size={18} color={theme.onAccent} />
            </Pressable>
            <Pressable
              testID="timer-expand"
              accessibilityLabel={room.t("expandTimer")}
              onPress={() => setTimerCollapsed(false)}
              style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 18 }}>⌃</Text>
            </Pressable>
          </View>
        ) : (
          <View testID="pomodoro-expanded" style={[glass, { padding: 18, borderRadius: 24 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: theme.accentFill,
                }}
              >
                <Ionicons name="flame" size={14} color={theme.accent} />
                <Text style={{ color: theme.accent, fontSize: 11, letterSpacing: 1, fontWeight: "700" }}>
                  {room.timer.phase === "focus" ? room.t("focus") : room.t("break")} · {room.timer.completedFocusSessions}{" "}
                  {room.t("done")}
                </Text>
              </View>
              <Pressable
                testID="timer-collapse"
                accessibilityLabel={room.t("collapseTimer")}
                onPress={() => setTimerCollapsed(true)}
                style={{ position: "absolute", right: 0, width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
              >
                <Text style={{ color: "#E2D4C5", fontSize: 22 }}>–</Text>
              </Pressable>
            </View>
            <Text testID="timer-display" style={[timerDigits, { textAlign: "center", marginTop: 8, fontSize: mobile ? 60 : 56 }]}>
              {formatTimerDisplay(room.displayMs)}
            </Text>
            <View
              style={{
                marginTop: 12,
                flexDirection: "row",
                backgroundColor: COZY_DOCK_THEME.trackInactive,
                borderRadius: 999,
                padding: 3,
                height: 46,
                gap: 4,
              }}
            >
              {(["25/5", "50/10", "custom"] as const).map((preset) => {
                const active = room.timer.preset === preset;
                return (
                  <Pressable
                    key={preset}
                    testID={`preset-${preset.replace("/", "-")}`}
                    onPress={() => room.setPreset(preset)}
                    style={{
                      flex: 1,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor: active ? theme.accentBorder : "transparent",
                      backgroundColor: active ? theme.accentFill : "transparent",
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      className="preset-label"
                      style={{
                        textAlign: "center",
                        color: active ? theme.accent : COZY_DOCK_THEME.textMuted,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {preset === "custom" ? room.t("custom") : preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {room.timer.preset === "custom" ? (
              <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                <TextInput
                  testID="custom-focus"
                  value={customFocus}
                  onChangeText={setCustomFocus}
                  keyboardType="number-pad"
                  style={miniInput}
                />
                <Text style={{ color: COZY_DOCK_THEME.textMuted }}>/</Text>
                <TextInput
                  testID="custom-break"
                  value={customBreak}
                  onChangeText={setCustomBreak}
                  keyboardType="number-pad"
                  style={miniInput}
                />
                <Pressable
                  testID="apply-custom"
                  onPress={() => room.setCustomDurations(Number(customFocus), Number(customBreak))}
                  style={[primaryBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={[primaryBtnText, { color: theme.onAccent }]}>{room.t("apply")}</Text>
                </Pressable>
              </View>
            ) : null}
            <View style={{ marginTop: 12, flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Pressable
                testID={room.timer.status === "running" ? "timer-pause" : "timer-start"}
                onPress={room.timer.status === "running" ? room.pause : room.start}
                style={[primaryBtn, { flex: 1, height: 50, borderRadius: 16, flexDirection: "row", gap: 8, backgroundColor: theme.accent }]}
              >
                <Ionicons
                  name={room.timer.status === "running" ? "pause" : "play"}
                  size={18}
                  color={theme.onAccent}
                />
                <Text style={[primaryBtnText, { color: theme.onAccent }]}>
                  {room.timer.status === "running"
                    ? room.t("pause")
                    : room.timer.status === "paused"
                      ? room.t("resume")
                      : room.t("start")}
                </Text>
              </Pressable>
              <Pressable testID="timer-reset" accessibilityLabel={room.t("reset")} onPress={room.reset} style={iconBtn}>
                <Ionicons name="refresh" size={22} color={COZY_DOCK_THEME.textPrimary} />
              </Pressable>
              <Pressable testID="timer-skip" accessibilityLabel={room.t("skip")} onPress={room.skip} style={iconBtn}>
                <Ionicons name="play-skip-forward" size={22} color={COZY_DOCK_THEME.textPrimary} />
              </Pressable>
            </View>
          </View>
        )}
      </View>

      {showNowFocusing && incomplete ? (
        <View
          testID="now-focusing"
          style={[
            glass,
            {
              position: FIXED,
              left: layout.preserveDesktopWeb ? 20 : layout.topBarLeft,
              bottom: layout.nowFocusingBottom,
              maxWidth: 240,
              padding: 10,
              zIndex: 30,
            },
          ]}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 10, letterSpacing: 1 }}>{room.t("nowFocusing")}</Text>
            <Pressable testID="now-focusing-dismiss" onPress={() => setFocusDismissedId(incomplete.id)}>
              <Text style={{ color: COZY_DOCK_THEME.textMuted }}>×</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
            <Pressable
              testID={`task-toggle-${incomplete.id}`}
              onPress={() => room.toggleDailyTask(incomplete.id)}
              style={checkboxStyle(false)}
            />
            <Text style={{ color: COZY_DOCK_THEME.textPrimary, flex: 1 }}>{incomplete.text}</Text>
          </View>
        </View>
      ) : null}

      <View
        testID="bottom-dock"
        onLayout={(event) => setDockHeight(event.nativeEvent.layout.height)}
        style={[
          glass,
          {
            position: FIXED,
            bottom: layout.dockBottom,
            left: mobile ? 16 : "50%",
            right: mobile ? 16 : undefined,
            transform: mobile ? undefined : [{ translateX: -210 }],
            width: mobile ? undefined : 420,
            zIndex: 40,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingVertical: 6,
            paddingHorizontal: 6,
            borderRadius: 24,
            gap: 4,
          },
        ]}
      >
        <DockButton
          testID="dock-scenes"
          label={room.t("scenes")}
          icon="image-outline"
          active={popover === "scenes"}
          theme={theme}
          onPress={() => setPopover((c) => toggleDockPopover(c, "scenes"))}
        />
        <DockButton
          testID="dock-mixer"
          label={room.t("dockMixer")}
          icon="options-outline"
          active={popover === "mixer"}
          theme={theme}
          onPress={() => setPopover((c) => toggleDockPopover(c, "mixer"))}
        />
        <DockButton
          testID="dock-tasks"
          label={room.t("tasks")}
          icon="checkbox-outline"
          badge={room.tasks.length > 0 ? room.tasks.length : undefined}
          active={popover === "tasks"}
          theme={theme}
          onPress={() => setPopover((c) => toggleDockPopover(c, "tasks"))}
        />
        <DockButton
          testID="master-mute"
          label={room.t("dockMute")}
          icon={room.mixer.masterMuted ? "volume-mute" : "volume-high"}
          active={room.mixer.masterMuted}
          muteIcon
          muted={room.mixer.masterMuted}
          theme={theme}
          onPress={room.toggleMute}
        />
      </View>

      {popover ? (
        <View
          testID={`popover-${popover}`}
          className="dock-pop"
          style={[
            glass,
            {
              position: FIXED,
              bottom: layout.popoverBottom,
              maxHeight: layout.popoverMaxHeight,
              zIndex: 35,
              padding: 12,
              borderRadius: 24,
              ...(mobile
                ? { left: 16, right: 16 }
                : popover === "scenes"
                  ? { left: "50%", width: 420, transform: [{ translateX: -210 }] }
                  : { left: "50%", width: 320, transform: [{ translateX: -160 }] }),
              opacity: 1,
            },
          ]}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700" }}>
              {popover === "scenes" ? room.t("scenes") : popover === "mixer" ? room.t("soundMixer") : room.t("tasks")}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {popover === "mixer" ? (
                <Pressable testID="mixer-master-mute" onPress={room.toggleMute}>
                  <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 12 }}>
                    {room.mixer.masterMuted ? room.t("unmute") : room.t("masterMute")}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                testID="popover-close"
                accessibilityLabel={room.t("close")}
                onPress={() => setPopover(null)}
                style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
              >
                <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 22 }}>×</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={{ maxHeight: Math.max(80, layout.popoverMaxHeight - 48) }}
            nestedScrollEnabled
            scrollEnabled={!layout.preserveDesktopWeb}
          >
          {popover === "scenes"
            ? room.scenes.map((item) => {
                const locked = isSceneLocked(room.entitlements, item);
                const active = item.id === room.scene.id;
                return (
                  <Pressable
                    key={item.id}
                    testID={`scene-${item.id}`}
                    onPress={() => room.selectScene(item.id)}
                    style={{
                      borderWidth: 1,
                      borderColor: active ? theme.accentBorder : COZY_DOCK_THEME.borderBronze,
                      borderRadius: 16,
                      padding: 12,
                      minHeight: 44,
                      marginBottom: 8,
                      backgroundColor: active ? theme.accentFill : "transparent",
                      opacity: locked ? 0.7 : 1,
                    }}
                  >
                    <Text style={{ color: COZY_DOCK_THEME.textPrimary }}>
                      {sceneLabel(room.locale, item.id)}
                      {locked ? ` · ${room.t("pro")} 🔒` : ""}
                    </Text>
                  </Pressable>
                );
              })
            : null}

          {popover === "mixer" ? <NowPlayingStrip theme={theme} /> : null}
          {popover === "mixer"
            ? AudioTrackManifest.map((track) => {
                const state = room.mixer.tracks[track.id];
                return (
                  <View key={track.id} style={{ marginBottom: 4 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Pressable
                        testID={`track-${track.id}-toggle`}
                        onPress={() => room.toggleTrack(track.id)}
                        style={{ minHeight: 44, justifyContent: "center" }}
                      >
                        <Text style={{ color: state.enabled ? theme.accent : COZY_DOCK_THEME.textPrimary }}>
                          {state.enabled ? "●" : "○"} {trackLabel(room.locale, track.id)}
                        </Text>
                      </Pressable>
                      <Text testID={`track-${track.id}-volume-label`} style={{ color: COZY_DOCK_THEME.textMuted }}>
                        {Math.round(state.volume * 100)}%
                      </Text>
                    </View>
                    <CozySlider
                      testID={`track-${track.id}-volume`}
                      value={state.volume}
                      onValueChange={(value) => room.changeVolume(track.id, value)}
                      accent={theme.accent}
                    />
                  </View>
                );
              })
            : null}

          {popover === "tasks" ? (
            <View>
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
                <TextInput
                  testID="task-input"
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={room.t("addTaskPlaceholder")}
                  placeholderTextColor={COZY_DOCK_THEME.textMuted}
                  style={[miniInput, { flex: 1, width: undefined, minHeight: 44 }]}
                  onSubmitEditing={() => {
                    room.addDailyTask(draft);
                    setDraft("");
                  }}
                />
                <Pressable
                  testID="task-add"
                  onPress={() => {
                    room.addDailyTask(draft);
                    setDraft("");
                  }}
                  style={[primaryBtn, { minHeight: 44, paddingHorizontal: 14, backgroundColor: theme.accent }]}
                >
                  <Text style={[primaryBtnText, { color: theme.onAccent }]}>{room.t("add")}</Text>
                </Pressable>
              </View>
              {room.tasks.length === 0 ? (
                <Text style={{ color: COZY_DOCK_THEME.textMuted }}>{room.t("noTasks")}</Text>
              ) : (
                <ScrollView testID="task-list" style={{ maxHeight: 220 }}>
                  {room.tasks.map((task) => (
                    <View key={task.id} testID={`task-${task.id}`} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <Pressable
                        testID={`task-toggle-${task.id}`}
                        onPress={() => room.toggleDailyTask(task.id)}
                        style={[checkboxStyle(task.completed), { width: 44, height: 44 }]}
                      >
                        {task.completed ? <Text style={{ color: theme.accent, fontSize: 10 }}>✓</Text> : null}
                      </Pressable>
                      {editingId === task.id ? (
                        <TextInput
                          testID={`task-edit-${task.id}`}
                          value={editingText}
                          onChangeText={(value) => {
                            setEditingText(value);
                            room.editDailyTask(task.id, value);
                          }}
                          onBlur={() => setEditingId(null)}
                          style={[miniInput, { flex: 1, width: undefined }]}
                        />
                      ) : (
                        <Text
                          testID={`task-text-${task.id}`}
                          style={{
                            flex: 1,
                            color: task.completed ? COZY_DOCK_THEME.textMuted : COZY_DOCK_THEME.textPrimary,
                            textDecorationLine: task.completed ? "line-through" : "none",
                          }}
                        >
                          {task.text}
                        </Text>
                      )}
                      <Pressable
                        testID={`task-edit-btn-${task.id}`}
                        onPress={() => {
                          setEditingId(task.id);
                          setEditingText(task.text);
                        }}
                        style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
                      >
                        <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 12 }}>{room.t("edit")}</Text>
                      </Pressable>
                      <Pressable
                        testID={`task-delete-${task.id}`}
                        onPress={() => room.deleteDailyTask(task.id)}
                        style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
                      >
                        <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 12 }}>{room.t("delete")}</Text>
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}
              <Pressable testID="clear-completed" onPress={room.clearCompletedTasks} style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 12 }}>{room.t("clearCompleted")}</Text>
              </Pressable>
            </View>
          ) : null}
          {room.lockedSceneMessage ? (
            <Text testID="locked-scene-message" style={{ color: theme.accent, marginTop: 6 }}>
              {room.lockedSceneMessage}
            </Text>
          ) : null}
          </ScrollView>
        </View>
      ) : null}

      {supportOpen ? (
        <View
          testID="tip-modal"
          className="dock-pop"
          style={[
            glass,
            {
              position: FIXED,
              left: mobile ? 12 : "50%",
              right: mobile ? 12 : undefined,
              top: Math.max(layout.topBarBottom + 12, Math.round(height * 0.3)),
              width: mobile ? undefined : 340,
              transform: mobile ? undefined : [{ translateX: -170 }],
              zIndex: 50,
              padding: 14,
            },
          ]}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700" }}>{room.t("supportTitle")}</Text>
            <Pressable testID="tip-close" accessibilityLabel={room.t("close")} onPress={() => setSupportOpen(false)}>
              <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 18 }}>×</Text>
            </Pressable>
          </View>
          <Text style={{ color: COZY_DOCK_THEME.textMuted, marginTop: 6, marginBottom: 10 }}>{room.t("supportBody")}</Text>
          {tipOptions.includes("kofi") && room.tipConfig.kofiUrl ? (
            <Pressable testID="tip-kofi" onPress={() => Linking.openURL(room.tipConfig.kofiUrl!)} style={[primaryBtn, { marginBottom: 8, backgroundColor: theme.accent }]}>
              <Text style={[primaryBtnText, { color: theme.onAccent }]}>{room.t("kofi")}</Text>
            </Pressable>
          ) : null}
          {tipOptions.includes("bmc") && room.tipConfig.bmcUrl ? (
            <Pressable testID="tip-bmc" onPress={() => Linking.openURL(room.tipConfig.bmcUrl!)} style={[primaryBtn, { marginBottom: 8, backgroundColor: theme.accent }]}>
              <Text style={[primaryBtnText, { color: theme.onAccent }]}>{room.t("bmc")}</Text>
            </Pressable>
          ) : null}
          {tipOptions.includes("sol") && room.tipConfig.solAddress ? (
            <Pressable
              testID="tip-sol-copy"
              onPress={async () => {
                await Clipboard.setStringAsync(room.tipConfig.solAddress!);
                setCopied(true);
              }}
              style={[primaryBtn, { minHeight: 44, backgroundColor: theme.accent }]}
            >
              <Text style={[primaryBtnText, { color: theme.onAccent }]}>{copied ? room.t("copiedSol") : room.t("copySol")}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function NowPlayingStrip({ theme }: { theme: SceneTheme }) {
  const room = useFocusRoom();
  const status = room.music.status;
  const title =
    status === "fallback"
      ? room.t("builtInSynth")
      : status === "loading"
        ? room.t("loadingTrack")
        : room.currentTrack?.title ?? room.t("builtInSynth");
  const subtitle =
    status === "fallback" || !room.currentTrack
      ? room.t("nowPlaying")
      : room.currentTrack.artist;
  const playing = status === "playing" || status === "fallback";

  return (
    <View
      testID="now-playing"
      style={{
        minHeight: 52,
        marginBottom: 8,
        paddingHorizontal: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COZY_DOCK_THEME.borderBronze,
        backgroundColor: "rgba(27, 21, 18, 0.88)",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          testID="now-playing-title"
          numberOfLines={1}
          style={{
            color: COZY_DOCK_THEME.textPrimary,
            fontSize: 12,
            overflow: "hidden",
          }}
        >
          {title}
        </Text>
        <Text numberOfLines={1} style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 10 }}>
          {subtitle}
        </Text>
      </View>
      <PlayerIcon
        testID="music-prev"
        label={room.t("previousTrack")}
        glyph="⏮"
        onPress={room.previousTrack}
        theme={theme}
      />
      <PlayerIcon
        testID="music-play"
        label={playing ? room.t("pause") : room.t("start")}
        glyph={playing ? "❚❚" : "▶"}
        onPress={() => {
          if (!room.mixer.tracks.lofi.enabled) room.toggleTrack("lofi");
          else room.toggleMusic();
        }}
        theme={theme}
      />
      <PlayerIcon testID="music-next" label={room.t("nextTrack")} glyph="⏭" onPress={room.nextTrack} theme={theme} />
      <PlayerIcon
        testID="music-shuffle"
        label={room.t("shuffle")}
        glyph="⇄"
        active={room.music.shuffle}
        onPress={room.toggleShuffle}
        theme={theme}
      />
    </View>
  );
}

function PlayerIcon({
  testID,
  label,
  glyph,
  onPress,
  active = false,
  theme,
}: {
  testID: string;
  label: string;
  glyph: string;
  onPress: () => void;
  active?: boolean;
  theme: SceneTheme;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: active ? theme.accentBorder : COZY_DOCK_THEME.borderBronze,
      }}
    >
      <Text style={{ color: active ? theme.accent : COZY_DOCK_THEME.textPrimary, fontSize: 12 }}>{glyph}</Text>
    </Pressable>
  );
}

function SpeakerIcon({ muted, accent }: { muted: boolean; accent: string }) {
  // Native Android previously drew a filled rectangle here, which read as a solid white square.
  // These geometric views render the same speaker and muted slash on Android and Web.
  const color = muted ? "#B8A694" : accent;
  return (
    <View
      testID="mute-icon"
      accessibilityLabel={muted ? "muted" : "unmuted"}
      {...({ dataSet: { color, muted: muted ? "true" : "false" } } as object)}
      style={{ width: 22, height: 18, justifyContent: "center" }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ width: 4, height: 7, borderRadius: 1, backgroundColor: color }} />
        <View
          style={{
            width: 0,
            height: 0,
            marginLeft: -1,
            borderTopWidth: 7,
            borderBottomWidth: 7,
            borderLeftWidth: 8,
            borderTopColor: "transparent",
            borderBottomColor: "transparent",
            borderLeftColor: color,
          }}
        />
        {muted ? null : (
          <View style={{ marginLeft: 3, justifyContent: "center", gap: 2 }}>
            <View style={{ width: 5, height: 5, borderRadius: 5, borderWidth: 1.5, borderColor: color, borderLeftColor: "transparent", borderBottomColor: "transparent", transform: [{ rotate: "45deg" }] }} />
            <View style={{ width: 8, height: 8, marginTop: -7, borderRadius: 8, borderWidth: 1.5, borderColor: color, borderLeftColor: "transparent", borderBottomColor: "transparent", transform: [{ rotate: "45deg" }] }} />
          </View>
        )}
      </View>
      {muted ? (
        <View
          style={{
            position: "absolute",
            right: 1,
            width: 12,
            height: 2,
            borderRadius: 1,
            backgroundColor: color,
            transform: [{ rotate: "-40deg" }],
          }}
        />
      ) : null}
    </View>
  );
}

function IconToggle({
  testID,
  accessibilityLabel,
  active,
  onPress,
  icon,
  theme,
}: {
  testID: string;
  accessibilityLabel: string;
  active: boolean;
  onPress: () => void;
  icon: "tv-outline" | "scanlines";
  theme: SceneTheme;
}) {
  const color = active ? theme.accent : COZY_DOCK_THEME.textMuted;
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: active ? theme.accentBorder : COZY_DOCK_THEME.borderBronze,
        backgroundColor: active ? theme.accentFill : theme.glassTint,
      }}
    >
      {icon === "scanlines" ? (
        <View testID={`${testID}-icon`} style={{ width: 22, height: 16, justifyContent: "space-between" }}>
          <View style={{ height: 2, borderRadius: 1, backgroundColor: color }} />
          <View style={{ height: 2, borderRadius: 1, backgroundColor: color }} />
          <View style={{ height: 2, borderRadius: 1, backgroundColor: color }} />
        </View>
      ) : (
        <Ionicons name="tv-outline" size={22} color={color} />
      )}
    </Pressable>
  );
}

function DockButton({
  testID,
  label,
  icon,
  active,
  onPress,
  badge,
  muteIcon = false,
  muted = false,
  theme,
}: {
  testID: string;
  label: string;
  icon: "image-outline" | "options-outline" | "checkbox-outline" | "volume-high" | "volume-mute";
  active: boolean;
  onPress: () => void;
  badge?: number;
  muteIcon?: boolean;
  muted?: boolean;
  theme: SceneTheme;
}) {
  const color = active ? theme.accent : muteIcon ? theme.accent : COZY_DOCK_THEME.textPrimary;
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        flex: 1,
        height: 60,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        borderWidth: 1,
        borderColor: active ? theme.accentBorder : "transparent",
        backgroundColor: active ? theme.accentFill : "rgba(26, 19, 17, 0.35)",
      }}
    >
      <View>
        {muteIcon ? <SpeakerIcon muted={muted} accent={theme.accent} /> : <Ionicons name={icon} size={22} color={color} />}
        {badge ? (
          <View
            style={{
              position: "absolute",
              top: -6,
              right: -10,
              minWidth: 16,
              height: 16,
              borderRadius: 8,
              paddingHorizontal: 4,
              backgroundColor: theme.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: theme.onAccent, fontSize: 9, fontWeight: "700" }}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={{ color: active ? theme.accent : COZY_DOCK_THEME.textMuted, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
}

function checkboxStyle(completed: boolean) {
  return {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COZY_DOCK_THEME.borderBronze,
    backgroundColor: "#1B1512",
    alignItems: "center" as const,
    justifyContent: "center" as const,
    opacity: completed ? 1 : 1,
  };
}

const pillStyle = { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 999 };
const pillText = { color: COZY_DOCK_THEME.textPrimary, fontSize: 11 };
const timerDigits = {
  color: COZY_DOCK_THEME.textPrimary,
  fontSize: 60,
  fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  letterSpacing: 1,
  fontWeight: "700" as const,
};
const primaryBtn = {
  backgroundColor: COZY_DOCK_THEME.accentAmber,
  borderRadius: 16,
  paddingHorizontal: 12,
  paddingVertical: 8,
  alignItems: "center" as const,
  justifyContent: "center" as const,
};
const primaryBtnText = { color: "#1A1311", fontWeight: "700" as const, fontSize: 15 };
const iconBtn = {
  width: 50,
  height: 50,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: COZY_DOCK_THEME.borderBronze,
  backgroundColor: COZY_DOCK_THEME.glassBg,
  alignItems: "center" as const,
  justifyContent: "center" as const,
};
const miniInput = {
  width: 48,
  color: COZY_DOCK_THEME.textPrimary,
  borderWidth: 1,
  borderColor: COZY_DOCK_THEME.borderBronze,
  borderRadius: 8,
  paddingHorizontal: 6,
  paddingVertical: 4,
  backgroundColor: "#1B1512",
};
