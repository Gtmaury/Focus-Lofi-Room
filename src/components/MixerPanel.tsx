import { Pressable, Text, View } from "react-native";

import { AudioTrackManifest } from "@/audio/AudioTrackManifest";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { COZY_THEME } from "@/theme/tokens";

import { CozySlider } from "./CozySlider";
import { HudPanel } from "./HudPanel";

export function MixerPanel() {
  const { mixer, toggleTrack, changeVolume, toggleMute } = useFocusRoom();

  return (
    <HudPanel className="w-full">
      <View className="mb-1 flex-row items-center justify-between">
        <Text className="font-mono text-sm uppercase" style={{ color: COZY_THEME.color.parchment }}>
          Sound mixer
        </Text>
        <Pressable
          testID="master-mute"
          onPress={toggleMute}
          className="px-2 py-1"
          style={{
            borderRadius: COZY_THEME.radius.control,
            borderWidth: 1,
            borderColor: COZY_THEME.color.bronzeBorder,
            backgroundColor: COZY_THEME.color.bronzeTint,
          }}
        >
          <Text className="font-mono text-xs" style={{ color: COZY_THEME.color.parchment }}>
            {mixer.masterMuted ? "Unmute" : "Master mute"}
          </Text>
        </Pressable>
      </View>
      {AudioTrackManifest.map((track) => {
        const state = mixer.tracks[track.id];
        return (
          <View key={track.id} className="mb-1">
            <View className="flex-row items-center justify-between">
              <Pressable testID={`track-${track.id}-toggle`} onPress={() => toggleTrack(track.id)}>
                <Text className="font-mono text-sm" style={{ color: COZY_THEME.color.parchment }}>
                  {state.enabled ? "●" : "○"} {track.label}
                </Text>
              </Pressable>
              <Text
                testID={`track-${track.id}-volume-label`}
                className="font-mono text-xs"
                style={{ color: COZY_THEME.color.sand }}
              >
                {Math.round(state.volume * 100)}%
              </Text>
            </View>
            <CozySlider
              testID={`track-${track.id}-volume`}
              value={state.volume}
              onValueChange={(value) => changeVolume(track.id, value)}
            />
          </View>
        );
      })}
    </HudPanel>
  );
}
