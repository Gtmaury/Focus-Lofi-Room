import { useState } from "react";
import { Linking, Modal, Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import { shouldShowTipButton, visibleTipOptions } from "@/domain/tips";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { COZY_THEME } from "@/theme/tokens";

export function TipJar() {
  const { tipConfig } = useFocusRoom();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const options = visibleTipOptions(tipConfig);

  if (!shouldShowTipButton(tipConfig)) return null;

  return (
    <>
      <Pressable
        testID="tip-button"
        onPress={() => setOpen(true)}
        className="px-3 py-1"
        style={{
          borderRadius: COZY_THEME.radius.control,
          borderWidth: 1,
          borderColor: COZY_THEME.color.bronzeBorder,
          backgroundColor: COZY_THEME.color.bronzeTint,
        }}
      >
        <Text className="font-mono text-xs" style={{ color: COZY_THEME.color.parchment }}>
          Support this free tool
        </Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 items-center justify-center px-4" style={{ backgroundColor: "rgba(27, 19, 14, 0.72)" }}>
          <View
            testID="tip-modal"
            className="w-full max-w-[360px] px-4 py-4"
            style={{
              backgroundColor: COZY_THEME.color.walnutDark,
              borderRadius: COZY_THEME.radius.control,
              borderWidth: 1,
              borderColor: COZY_THEME.color.bronzeBorderStrong,
            }}
          >
            <Text className="font-mono text-lg" style={{ color: COZY_THEME.color.parchment }}>
              Support this free tool
            </Text>
            <Text className="mt-1 font-mono text-xs" style={{ color: COZY_THEME.color.sand }}>
              Optional tips keep the room free and offline-friendly.
            </Text>
            <View className="mt-4 gap-2">
              {options.includes("kofi") && tipConfig.kofiUrl ? (
                <Pressable
                  testID="tip-kofi"
                  onPress={() => Linking.openURL(tipConfig.kofiUrl!)}
                  className="px-3 py-2"
                  style={{ backgroundColor: COZY_THEME.color.amber, borderRadius: COZY_THEME.radius.control }}
                >
                  <Text className="text-center font-mono font-bold" style={{ color: COZY_THEME.color.espresso }}>
                    Ko-fi
                  </Text>
                </Pressable>
              ) : null}
              {options.includes("bmc") && tipConfig.bmcUrl ? (
                <Pressable
                  testID="tip-bmc"
                  onPress={() => Linking.openURL(tipConfig.bmcUrl!)}
                  className="px-3 py-2"
                  style={{ backgroundColor: COZY_THEME.color.amber, borderRadius: COZY_THEME.radius.control }}
                >
                  <Text className="text-center font-mono font-bold" style={{ color: COZY_THEME.color.espresso }}>
                    Buy Me a Coffee
                  </Text>
                </Pressable>
              ) : null}
              {options.includes("sol") && tipConfig.solAddress ? (
                <Pressable
                  testID="tip-sol-copy"
                  onPress={async () => {
                    await Clipboard.setStringAsync(tipConfig.solAddress!);
                    setCopied(true);
                  }}
                  className="px-3 py-2"
                  style={{
                    borderRadius: COZY_THEME.radius.control,
                    borderWidth: 1,
                    borderColor: COZY_THEME.color.bronzeBorder,
                  }}
                >
                  <Text className="text-center font-mono" style={{ color: COZY_THEME.color.parchment }}>
                    {copied ? "Copied USDT-SOL address" : "Copy USDT-SOL address"}
                  </Text>
                  <Text className="mt-1 text-center font-mono text-[10px]" style={{ color: COZY_THEME.color.sand }}>
                    {tipConfig.solAddress}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <Pressable testID="tip-close" onPress={() => setOpen(false)} className="mt-4">
              <Text className="text-center font-mono text-xs" style={{ color: COZY_THEME.color.sand }}>
                Close
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
