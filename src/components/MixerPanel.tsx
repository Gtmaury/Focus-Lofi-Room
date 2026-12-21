import Slider from "@react-native-community/slider";
import { Pressable, Text, View } from "react-native";

import { AudioTrackManifest } from "@/audio/AudioTrackManifest";
import { useFocusRoom } from "@/providers/FocusRoomProvider";

import { HudPanel } from "./HudPanel";

export function MixerPanel() {
  const { scene, mixer, toggleTrack, changeVolume, toggleMute } = useFocusRoom();

  return (
    <HudPanel accentColor={scene.accentColor} className="w-full">
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="font-mono text-sm text-[#d7ffe8]">Sound mixer</Text>
        <Pressable
          testID="master-mute"
          onPress={toggleMute}
          className="border-2 border-white/40 px-2 py-1"
        >
          <Text className="font-mono text-xs text-white">{mixer.masterMuted ? "Unmute" : "Master mute"}</Text>
        </Pressable>
      </View>
      {AudioTrackManifest.map((track) => {
        const state = mixer.tracks[track.id];
        return (
          <View key={track.id} className="mb-2">
            <View className="flex-row items-center justify-between">
              <Pressable testID={`track-${track.id}-toggle`} onPress={() => toggleTrack(track.id)}>
                <Text className="font-mono text-sm text-white">
                  {state.enabled ? "●" : "○"} {track.label}
                </Text>
              </Pressable>
              <Text testID={`track-${track.id}-volume-label`} className="text-xs text-slate-300">
                {Math.round(state.volume * 100)}%
              </Text>
            </View>
            <Slider
              testID={`track-${track.id}-volume`}
              minimumValue={0}
              maximumValue={1}
              step={0.01}
              value={state.volume}
              onValueChange={(value) => changeVolume(track.id, value)}
              minimumTrackTintColor={scene.accentColor}
              maximumTrackTintColor="rgba(255,255,255,0.2)"
              thumbTintColor="#ffffff"
            />
          </View>
        );
      })}
    </HudPanel>
  );
}
