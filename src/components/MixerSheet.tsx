import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { CozySlider } from "@/components/CozySlider";
import { CloseButton } from "@/components/ScenesSheet";
import { AudioTrackManifest } from "@/audio/AudioTrackManifest";
import { trackLabel } from "@/domain/i18n";
import { playableTracks } from "@/audio/trackManifest";
import { displayVolume } from "@/domain/mixer";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { glassSurface } from "@/theme/glass";
import type { SceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";

const CHANNEL_ICONS = {
  lofi: "musical-notes",
  rain: "rainy",
  fireplace: "flame",
  vinyl: "disc",
  cafe: "cafe",
} as const;

export function MixerSheet({
  theme,
  maxHeight,
  onClose,
}: {
  theme: SceneTheme;
  maxHeight: number;
  onClose: () => void;
}) {
  const room = useFocusRoom();
  const tracks = playableTracks({ version: 0, updatedAt: "", tracks: room.trackList });
  const playing = room.music.status === "playing" || room.music.status === "fallback";
  const title = room.currentTrack?.title ?? room.t("builtInSynth");
  const subtitle = room.currentTrack ? `${room.currentTrack.artist} · LO-FI BEATS` : room.t("nowPlaying");

  function toggleMusic() {
    if (!room.mixer.tracks.lofi.enabled) room.toggleTrack("lofi");
    else room.toggleMusic();
  }

  return (
    <View testID="popover-mixer" style={[glassSurface(theme, 28), { padding: 16, maxHeight, overflow: "hidden" }]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", fontSize: 18 }}>{room.t("soundMixer")}</Text>
        <CloseButton theme={theme} onPress={onClose} label={room.t("close")} />
      </View>

      <ScrollView style={{ flexShrink: 1 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        <View
          testID="now-playing"
          style={{
            borderRadius: 18,
            borderWidth: 1,
            borderColor: COZY_DOCK_THEME.borderBronze,
            backgroundColor: "rgba(14, 10, 9, 0.55)",
            padding: 12,
            gap: 10,
            marginBottom: 14,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: theme.accentFill,
                borderWidth: 1,
                borderColor: theme.accentBorder,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="musical-notes" size={22} color={theme.accent} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                testID="now-playing-title"
                numberOfLines={1}
                style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", fontSize: 14 }}
              >
                {title}
              </Text>
              <Text numberOfLines={1} style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 10, letterSpacing: 0.6 }}>
                {subtitle}
              </Text>
            </View>
            <PlayerButton testID="music-prev" label={room.t("previousTrack")} icon="play-skip-back" onPress={room.previousTrack} />
            <Pressable
              testID="music-play"
              accessibilityLabel={playing ? room.t("pause") : room.t("start")}
              onPress={toggleMusic}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: theme.accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name={playing ? "pause" : "play"} size={20} color={theme.onAccent} />
            </Pressable>
            <PlayerButton testID="music-next" label={room.t("nextTrack")} icon="play-skip-forward" onPress={room.nextTrack} />
            <PlayerButton
              testID="music-shuffle"
              label={room.t("shuffle")}
              icon="shuffle"
              active={room.music.shuffle}
              accent={theme.accent}
              onPress={room.toggleShuffle}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {tracks.slice(0, 6).map((track) => {
              const active = track.id === room.music.currentTrackId;
              return (
                <Pressable
                  key={track.id}
                  testID={`track-chip-${track.id}`}
                  onPress={() => {
                    if (!room.mixer.tracks.lofi.enabled) room.toggleTrack("lofi");
                    room.playTrack(track.id);
                  }}                  style={{
                    paddingHorizontal: 12,
                    height: 34,
                    borderRadius: 999,
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: active ? theme.accentBorder : COZY_DOCK_THEME.borderBronze,
                    backgroundColor: active ? theme.accentFill : "transparent",
                  }}
                >
                  <Text numberOfLines={1} style={{ color: active ? theme.accent : COZY_DOCK_THEME.textMuted, fontSize: 11, fontWeight: "600" }}>
                    {track.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
          <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 10, letterSpacing: 1.2, fontWeight: "700" }}>
            {room.t("ambientChannels")}
          </Text>
          <Pressable
            testID="mixer-master-mute"
            onPress={room.toggleMute}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              paddingHorizontal: 10,
              height: 30,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: room.mixer.masterMuted ? theme.accentBorder : COZY_DOCK_THEME.borderBronze,
              backgroundColor: room.mixer.masterMuted ? theme.accentFill : "transparent",
            }}
          >
            <Ionicons
              name={room.mixer.masterMuted ? "volume-mute" : "volume-high"}
              size={13}
              color={room.mixer.masterMuted ? theme.accent : COZY_DOCK_THEME.textMuted}
            />
            <Text style={{ color: room.mixer.masterMuted ? theme.accent : COZY_DOCK_THEME.textMuted, fontSize: 11 }}>
              {room.t("muteAll")}
            </Text>
          </Pressable>
        </View>

        {AudioTrackManifest.map((track) => {
          const enabled = room.mixer.tracks[track.id].enabled;
          const volume = displayVolume(room.mixer, track.id);
          const label = trackLabel(room.locale, track.id);
          return (
            <View key={track.id} testID={`track-${track.id}-row`} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 }}>
              <Pressable
                testID={`track-${track.id}-name`}
                onPress={() => room.toggleTrack(track.id)}
                style={{ flexDirection: "row", alignItems: "center", gap: 6, width: 92, minHeight: 40 }}
              >
                <Ionicons name={CHANNEL_ICONS[track.id]} size={16} color={enabled ? theme.accent : COZY_DOCK_THEME.textMuted} />
                <Text numberOfLines={2} style={{ color: enabled ? theme.accent : COZY_DOCK_THEME.textPrimary, fontSize: 11, lineHeight: 13, flex: 1 }}>
                  {label}
                </Text>
              </Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <CozySlider
                  testID={`track-${track.id}-volume`}
                  value={volume}
                  onValueChange={(value) => room.changeVolume(track.id, value)}
                  accent={theme.accent}
                />
              </View>
              <Text testID={`track-${track.id}-volume-label`} style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 11, width: 34, textAlign: "right" }}>
                {Math.round(volume * 100)}%
              </Text>
              <Pressable
                testID={`track-${track.id}-toggle`}
                accessibilityRole="switch"
                accessibilityLabel={label}
                accessibilityState={{ checked: enabled }}
                aria-checked={enabled}
                onPress={() => room.toggleTrack(track.id)}
                style={{ width: 44, height: 40, alignItems: "center", justifyContent: "center" }}
              >
                <View
                  style={{
                    width: 40,
                    height: 22,
                    borderRadius: 11,
                    borderWidth: 1,
                    padding: 2,
                    alignItems: enabled ? "flex-end" : "flex-start",
                    borderColor: enabled ? theme.accent : COZY_DOCK_THEME.borderBronze,
                    backgroundColor: enabled ? theme.accent : "rgba(14, 10, 9, 0.7)",
                  }}
                >
                  <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: enabled ? theme.onAccent : COZY_DOCK_THEME.textMuted }} />
                </View>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

function PlayerButton({
  testID,
  label,
  icon,
  onPress,
  active = false,
  accent,
}: {
  testID: string;
  label: string;
  icon: "play-skip-back" | "play-skip-forward" | "shuffle";
  onPress: () => void;
  active?: boolean;
  accent?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: active ? 1 : 0,
        borderColor: accent ?? "transparent",
        backgroundColor: active && accent ? `${accent}22` : "transparent",
      }}
    >
      <Ionicons name={icon} size={18} color={active && accent ? accent : COZY_DOCK_THEME.textPrimary} />
    </Pressable>
  );
}
