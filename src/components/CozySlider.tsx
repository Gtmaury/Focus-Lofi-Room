import { Platform, View } from "react-native";
import Slider from "@react-native-community/slider";

import { COZY_DOCK_THEME } from "@/theme/tokens";

export function CozySlider({
  testID,
  value,
  onValueChange,
}: {
  testID: string;
  value: number;
  onValueChange: (value: number) => void;
}) {
  if (Platform.OS === "web") {
    const fill = Math.round(value * 100);
    return (
      <View className="w-full py-1">
        <input
          className="cozy-slider"
          data-testid={testID}
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={value}
          onChange={(event) => onValueChange(Number(event.currentTarget.value))}
          style={{
            background: `linear-gradient(to right, ${COZY_DOCK_THEME.accentAmber} 0%, ${COZY_DOCK_THEME.accentAmber} ${fill}%, ${COZY_DOCK_THEME.trackInactive} ${fill}%, ${COZY_DOCK_THEME.trackInactive} 100%)`,
          }}
        />
      </View>
    );
  }

  return (
    <Slider
      testID={testID}
      minimumValue={0}
      maximumValue={1}
      step={0.01}
      value={value}
      onValueChange={onValueChange}
      minimumTrackTintColor={COZY_DOCK_THEME.accentAmber}
      maximumTrackTintColor={COZY_DOCK_THEME.trackInactive}
      thumbTintColor={COZY_DOCK_THEME.accentAmber}
    />
  );
}
