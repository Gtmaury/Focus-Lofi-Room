import { useState } from "react";
import { Linking, Modal, Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import { shouldShowTipButton, visibleTipOptions } from "@/domain/tips";
import { useFocusRoom } from "@/providers/FocusRoomProvider";

export function TipJar() {
  const { tipConfig, scene } = useFocusRoom();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const options = visibleTipOptions(tipConfig);

  if (!shouldShowTipButton(tipConfig)) return null;

  return (
    <>
      <Pressable
        testID="tip-button"
        onPress={() => setOpen(true)}
        className="rounded-md border border-white/25 px-3 py-1"
      >
        <Text className="text-xs text-white">Support this free tool</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 items-center justify-center bg-black/60 px-4">
          <View
            testID="tip-modal"
            className="w-full max-w-[360px] rounded-xl border px-4 py-4"
            style={{ backgroundColor: "#101424", borderColor: `${scene.accentColor}88` }}
          >
            <Text className="text-lg font-semibold text-white">Support this free tool</Text>
            <Text className="mt-1 text-xs text-slate-300">Optional tips keep the room free and offline-friendly.</Text>
            <View className="mt-4 gap-2">
              {options.includes("kofi") && tipConfig.kofiUrl ? (
                <Pressable
                  testID="tip-kofi"
                  onPress={() => Linking.openURL(tipConfig.kofiUrl!)}
                  className="rounded-md bg-white px-3 py-2"
                >
                  <Text className="text-center font-semibold text-slate-950">Ko-fi</Text>
                </Pressable>
              ) : null}
              {options.includes("bmc") && tipConfig.bmcUrl ? (
                <Pressable
                  testID="tip-bmc"
                  onPress={() => Linking.openURL(tipConfig.bmcUrl!)}
                  className="rounded-md bg-white px-3 py-2"
                >
                  <Text className="text-center font-semibold text-slate-950">Buy Me a Coffee</Text>
                </Pressable>
              ) : null}
              {options.includes("sol") && tipConfig.solAddress ? (
                <Pressable
                  testID="tip-sol-copy"
                  onPress={async () => {
                    await Clipboard.setStringAsync(tipConfig.solAddress!);
                    setCopied(true);
                  }}
                  className="rounded-md border border-white/25 px-3 py-2"
                >
                  <Text className="text-center text-white">{copied ? "Copied USDT-SOL address" : "Copy USDT-SOL address"}</Text>
                  <Text className="mt-1 text-center text-[10px] text-slate-400">{tipConfig.solAddress}</Text>
                </Pressable>
              ) : null}
            </View>
            <Pressable testID="tip-close" onPress={() => setOpen(false)} className="mt-4">
              <Text className="text-center text-xs text-slate-300">Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
