import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StatusBar, Text, TextInput, useWindowDimensions, View } from "react-native";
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
import * as Clipboard from "expo-clipboard";
import { Linking } from "react-native";

const FIXED = "absolute" as const;

export default function FocusRoomScreen() {
  const room = useFocusRoom();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState(false);
  const [compactTopBar, setCompactTopBar] = useState(false);
  const [topBarHeight, setTopBarHeight] = useState(36);
  const [dockHeight, setDockHeight] = useState(60);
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
      backgroundColor: COZY_DOCK_THEME.glassBg,
      borderWidth: 1,
      borderColor: COZY_DOCK_THEME.borderBronze,
      borderRadius: 12,
      ...(Platform.OS === "web"
        ? ({ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" } as object)
        : null),
    }),
    [],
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
          left: layout.topBarLeft,
          right: layout.topBarRight,
          zIndex: 30,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: compactTopBar ? 6 : 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flexShrink: 0 }}>
          <Text
            testID="wordmark"
            numberOfLines={1}
            style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", letterSpacing: 1, fontSize: 14, flexShrink: 0 }}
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
          <View style={[glass, { flexDirection: "row", borderRadius: 999, overflow: "hidden" }]}>
            {(["en", "es"] as const).map((code) => (
              <Pressable
                key={code}
                testID={`locale-${code}`}
                onPress={() => room.setLocale(code)}
                style={{
                  minWidth: 36,
                  paddingHorizontal: 8,
                  paddingVertical: 6,
                  backgroundColor: room.locale === code ? "rgba(242,176,94,0.18)" : "transparent",
                }}
              >
                <Text
                  style={{
                    color: room.locale === code ? COZY_DOCK_THEME.accentAmber : COZY_DOCK_THEME.textMuted,
                    fontWeight: "700",
                    fontSize: 11,
                    textAlign: "center",
                  }}
                >
                  {code.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pill
            testID="crt-toggle"
            label={compactTopBar ? "▣" : room.t("crt")}
            accessibilityLabel={room.t("crt")}
            active={room.display.crt}
            onPress={room.toggleCrtPref}
            icon={compactTopBar ? undefined : "▣"}
            compact={compactTopBar}
          />
          <Pill
            testID="scanlines-toggle"
            label={compactTopBar ? "≡" : room.t("scanlines")}
            accessibilityLabel={room.t("scanlines")}
            active={room.display.scanlines}
            onPress={room.toggleScanlinesPref}
            icon={compactTopBar ? undefined : "≡"}
            compact={compactTopBar}
          />
          {shouldShowTipButton(room.tipConfig) ? (
            <Pressable
              testID="tip-button"
              accessibilityLabel={room.t("support")}
              onPress={() => {
                setPopover(null);
                setSupportOpen(true);
              }}
              style={[
                glass,
                compactTopBar
                  ? { width: 36, height: 36, paddingHorizontal: 0, alignItems: "center", justifyContent: "center", borderRadius: 999 }
                  : pillStyle,
              ]}
            >
              <Text style={pillText}>{compactTopBar ? "♥" : `♥ ${room.t("support")}`}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View
        testID="pomodoro-card"
        style={{
          position: FIXED,
          top: layout.pomodoroTop,
          left: layout.preserveDesktopWeb ? 20 : layout.topBarLeft,
          width: mobile ? Math.min(256, width - layout.topBarLeft - layout.topBarRight) : 256,
          zIndex: 30,
        }}
      >
        {timerCollapsed ? (
          <View testID="pomodoro-collapsed" style={[glass, { flexDirection: "row", alignItems: "center", padding: 10, gap: 8 }]}>
            <Text testID="timer-display" style={timerDigits}>
              {formatTimerDisplay(room.displayMs)}
            </Text>
            <Pressable
              testID={room.timer.status === "running" ? "timer-pause" : "timer-start"}
              onPress={room.timer.status === "running" ? room.pause : room.start}
              style={primaryBtn}
            >
              <Text style={primaryBtnText}>{room.timer.status === "running" ? "❚❚" : "▶"}</Text>
            </Pressable>
            <Pressable testID="timer-expand" accessibilityLabel={room.t("expandTimer")} onPress={() => setTimerCollapsed(false)}>
              <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 16 }}>⌃</Text>
            </Pressable>
          </View>
        ) : (
          <View testID="pomodoro-expanded" style={[glass, { padding: 12 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View
                  className={room.timer.status === "running" && !reducedMotion ? "timer-dot-pulse" : undefined}
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 7,
                    backgroundColor: room.timer.status === "running" ? COZY_DOCK_THEME.accentAmber : COZY_DOCK_THEME.textMuted,
                  }}
                />
                <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 11, letterSpacing: 1 }}>
                  {room.timer.phase === "focus" ? room.t("focus") : room.t("break")} · {room.timer.completedFocusSessions}{" "}
                  {room.t("done")}
                </Text>
              </View>
              <Pressable testID="timer-collapse" accessibilityLabel={room.t("collapseTimer")} onPress={() => setTimerCollapsed(true)}>
                <Text style={{ color: "#E2D4C5", fontSize: 18 }}>–</Text>
              </Pressable>
            </View>
            <Text testID="timer-display" style={[timerDigits, { textAlign: "center", marginTop: 6 }]}>
              {formatTimerDisplay(room.displayMs)}
            </Text>
            <View
              style={{
                marginTop: 10,
                flexDirection: "row",
                backgroundColor: COZY_DOCK_THEME.trackInactive,
                borderRadius: 10,
                padding: 3,
                gap: 3,
              }}
            >
              {(["25/5", "50/10", "custom"] as const).map((preset) => (
                <Pressable
                  key={preset}
                  testID={`preset-${preset.replace("/", "-")}`}
                  onPress={() => room.setPreset(preset)}
                  style={{
                    flexGrow: preset === "custom" ? 1 : 0,
                    flexShrink: 0,
                    paddingVertical: 6,
                    paddingHorizontal: preset === "custom" ? 6 : 8,
                    borderRadius: 8,
                    backgroundColor: room.timer.preset === preset ? "rgba(242,176,94,0.18)" : "transparent",
                  }}
                >
                  <Text
                    numberOfLines={1}
                    className="preset-label"
                    style={{
                      textAlign: "center",
                      color: room.timer.preset === preset ? COZY_DOCK_THEME.accentAmber : COZY_DOCK_THEME.textMuted,
                      fontSize: 11,
                    }}
                  >
                    {preset === "custom" ? room.t("custom") : preset}
                  </Text>
                </Pressable>
              ))}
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
                  style={primaryBtn}
                >
                  <Text style={primaryBtnText}>{room.t("apply")}</Text>
                </Pressable>
              </View>
            ) : null}
            <View style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                testID={room.timer.status === "running" ? "timer-pause" : "timer-start"}
                onPress={room.timer.status === "running" ? room.pause : room.start}
                style={[primaryBtn, { flex: 1 }]}
              >
                <Text style={primaryBtnText}>
                  {room.timer.status === "running"
                    ? room.t("pause")
                    : room.timer.status === "paused"
                      ? room.t("resume")
                      : room.t("start")}
                </Text>
              </Pressable>
              <Pressable testID="timer-reset" accessibilityLabel={room.t("reset")} onPress={room.reset} style={iconBtn}>
                <Text style={{ color: COZY_DOCK_THEME.textPrimary }}>↺</Text>
              </Pressable>
              <Pressable testID="timer-skip" accessibilityLabel={room.t("skip")} onPress={room.skip} style={iconBtn}>
                <Text style={{ color: COZY_DOCK_THEME.textPrimary }}>⏭</Text>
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
            alignSelf: "center",
            left: "50%",
            transform: [{ translateX: mobile ? -150 : -168 }],
            width: mobile ? 300 : 336,
            zIndex: 40,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-around",
            paddingVertical: 8,
            paddingHorizontal: 8,
            borderRadius: 999,
          },
        ]}
      >
        <DockButton testID="dock-scenes" label={room.t("scenes")} active={popover === "scenes"} onPress={() => setPopover((c) => toggleDockPopover(c, "scenes"))} />
        <DockButton testID="dock-mixer" label={room.t("mixer")} active={popover === "mixer"} onPress={() => setPopover((c) => toggleDockPopover(c, "mixer"))} />
        <DockButton
          testID="dock-tasks"
          label={`${room.t("tasks")} (${room.tasks.length})`}
          active={popover === "tasks"}
          onPress={() => setPopover((c) => toggleDockPopover(c, "tasks"))}
        />
        <View style={{ width: 1, height: 18, backgroundColor: COZY_DOCK_THEME.borderBronze }} />
        <Pressable
          testID="master-mute"
          accessibilityLabel={room.mixer.masterMuted ? room.t("unmute") : room.t("masterMute")}
          onPress={room.toggleMute}
          style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
        >
          <SpeakerIcon muted={room.mixer.masterMuted} />
        </Pressable>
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
              ...(mobile
                ? { left: 12, right: 12 }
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
              <Pressable testID="popover-close" accessibilityLabel={room.t("close")} onPress={() => setPopover(null)}>
                <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 18 }}>×</Text>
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
                      borderColor: active ? COZY_DOCK_THEME.accentAmber : COZY_DOCK_THEME.borderBronze,
                      borderRadius: 10,
                      padding: 8,
                      marginBottom: 6,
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

          {popover === "mixer" ? <NowPlayingStrip /> : null}
          {popover === "mixer"
            ? AudioTrackManifest.map((track) => {
                const state = room.mixer.tracks[track.id];
                return (
                  <View key={track.id} style={{ marginBottom: 4 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Pressable testID={`track-${track.id}-toggle`} onPress={() => room.toggleTrack(track.id)}>
                        <Text style={{ color: COZY_DOCK_THEME.textPrimary }}>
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
                  style={[miniInput, { flex: 1, width: undefined }]}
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
                  style={primaryBtn}
                >
                  <Text style={primaryBtnText}>{room.t("add")}</Text>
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
                        style={checkboxStyle(task.completed)}
                      >
                        {task.completed ? <Text style={{ color: COZY_DOCK_THEME.accentAmber, fontSize: 10 }}>✓</Text> : null}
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
                      >
                        <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 11 }}>{room.t("edit")}</Text>
                      </Pressable>
                      <Pressable testID={`task-delete-${task.id}`} onPress={() => room.deleteDailyTask(task.id)}>
                        <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 11 }}>{room.t("delete")}</Text>
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}
              <Pressable testID="clear-completed" onPress={room.clearCompletedTasks}>
                <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 11, marginTop: 4 }}>{room.t("clearCompleted")}</Text>
              </Pressable>
            </View>
          ) : null}
          {room.lockedSceneMessage ? (
            <Text testID="locked-scene-message" style={{ color: COZY_DOCK_THEME.accentAmber, marginTop: 6 }}>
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
            <Pressable testID="tip-kofi" onPress={() => Linking.openURL(room.tipConfig.kofiUrl!)} style={[primaryBtn, { marginBottom: 8 }]}>
              <Text style={primaryBtnText}>{room.t("kofi")}</Text>
            </Pressable>
          ) : null}
          {tipOptions.includes("bmc") && room.tipConfig.bmcUrl ? (
            <Pressable testID="tip-bmc" onPress={() => Linking.openURL(room.tipConfig.bmcUrl!)} style={[primaryBtn, { marginBottom: 8 }]}>
              <Text style={primaryBtnText}>{room.t("bmc")}</Text>
            </Pressable>
          ) : null}
          {tipOptions.includes("sol") && room.tipConfig.solAddress ? (
            <Pressable
              testID="tip-sol-copy"
              onPress={async () => {
                await Clipboard.setStringAsync(room.tipConfig.solAddress!);
                setCopied(true);
              }}
              style={iconBtn}
            >
              <Text style={{ color: COZY_DOCK_THEME.textPrimary }}>{copied ? room.t("copiedSol") : room.t("copySol")}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function NowPlayingStrip() {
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
        height: 44,
        marginBottom: 8,
        paddingHorizontal: 8,
        borderRadius: 10,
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
      />
      <PlayerIcon
        testID="music-play"
        label={playing ? room.t("pause") : room.t("start")}
        glyph={playing ? "❚❚" : "▶"}
        onPress={() => {
          if (!room.mixer.tracks.lofi.enabled) room.toggleTrack("lofi");
          else room.toggleMusic();
        }}
      />
      <PlayerIcon testID="music-next" label={room.t("nextTrack")} glyph="⏭" onPress={room.nextTrack} />
      <PlayerIcon
        testID="music-shuffle"
        label={room.t("shuffle")}
        glyph="⇄"
        active={room.music.shuffle}
        onPress={room.toggleShuffle}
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
}: {
  testID: string;
  label: string;
  glyph: string;
  onPress: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 28,
        height: 28,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: active ? COZY_DOCK_THEME.accentAmber : COZY_DOCK_THEME.borderBronze,
      }}
    >
      <Text style={{ color: active ? COZY_DOCK_THEME.accentAmber : COZY_DOCK_THEME.textPrimary, fontSize: 12 }}>{glyph}</Text>
    </Pressable>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  // Native Android previously drew a filled rectangle here, which read as a solid white square.
  // These geometric views render the same speaker and muted slash on Android and Web.
  const color = muted ? "#F2B05E" : "#F5ECE2";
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

function Pill({
  testID,
  label,
  active,
  onPress,
  icon,
  accessibilityLabel,
  compact = false,
}: {
  testID: string;
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: string;
  accessibilityLabel?: string;
  compact?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={{
        minWidth: compact ? 36 : 44,
        width: compact ? 36 : undefined,
        height: compact ? 36 : undefined,
        paddingHorizontal: compact ? 0 : 8,
        paddingVertical: compact ? 0 : 6,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? COZY_DOCK_THEME.borderActive : COZY_DOCK_THEME.borderBronze,
        backgroundColor: active ? "rgba(242,176,94,0.16)" : COZY_DOCK_THEME.glassBg,
      }}
    >
      <Text style={{ color: active ? COZY_DOCK_THEME.accentAmber : COZY_DOCK_THEME.textMuted, fontSize: 11 }}>
        {icon ? `${icon} ` : ""}
        {label}
      </Text>
    </Pressable>
  );
}

function DockButton({
  testID,
  label,
  active,
  onPress,
}: {
  testID: string;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={{ minWidth: 44, minHeight: 44, paddingHorizontal: 6, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ color: active ? COZY_DOCK_THEME.accentAmber : COZY_DOCK_THEME.textPrimary, fontSize: 12 }}>{label}</Text>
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
  fontSize: 40,
  fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  letterSpacing: 1,
};
const primaryBtn = {
  backgroundColor: COZY_DOCK_THEME.accentAmber,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 8,
  alignItems: "center" as const,
};
const primaryBtnText = { color: "#1B1512", fontWeight: "700" as const, fontSize: 12 };
const iconBtn = {
  width: 36,
  height: 36,
  borderRadius: 10,
  borderWidth: 1,
  borderColor: COZY_DOCK_THEME.borderBronze,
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
