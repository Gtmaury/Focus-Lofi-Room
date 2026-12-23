import { useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import { CloseButton } from "@/components/ScenesSheet";
import { visibleTipOptions } from "@/domain/tips";
import type { TipOption } from "@/domain/types";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { glassSurface } from "@/theme/glass";
import type { SceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";

export function SupportSheet({
  theme,
  maxHeight,
  onClose,
}: {
  theme: SceneTheme;
  maxHeight: number;
  onClose: () => void;
}) {
  const room = useFocusRoom();
  const [copied, setCopied] = useState<TipOption | null>(null);
  const config = room.tipConfig;
  const options = visibleTipOptions(config);

  async function copy(option: TipOption, value: string) {
    // The value stays selectable on screen, so a refused clipboard only skips the confirmation.
    const ok = await Clipboard.setStringAsync(value).catch(() => false);
    setCopied(ok ? option : null);
  }

  const action = (testID: string, label: string, onPress: () => void) => (
    <Pressable testID={testID} onPress={onPress} style={[button, { backgroundColor: theme.accent }]}>
      <Text style={{ color: theme.onAccent, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );

  const copyRow = (option: TipOption, testID: string, label: string, value: string, href?: string) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 11 }}>{label}</Text>
        {href ? (
          // A real anchor, so the browser can open, long-press or copy it like any link.
          <a
            data-testid={`${testID}-value`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: theme.accent, fontSize: 13, fontFamily: "sans-serif", overflowWrap: "anywhere" }}
          >
            {value}
          </a>
        ) : (
          <Text testID={`${testID}-value`} selectable style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 13 }}>
            {value}
          </Text>
        )}
      </View>
      <Pressable
        testID={`${testID}-copy`}
        accessibilityLabel={`${room.t("copy")} ${label}`}
        onPress={() => copy(option, value)}
        style={[button, { backgroundColor: theme.accent, paddingHorizontal: 16 }]}
      >
        <Text style={{ color: theme.onAccent, fontWeight: "700", fontSize: 13 }}>
          {copied === option ? room.t("copied") : room.t("copy")}
        </Text>
      </Pressable>
    </View>
  );

  // 600px source with 15px modules: multiples of 40 keep every module a whole number of pixels.
  const qrSize = maxHeight < 440 ? 160 : 200;

  return (
    <View testID="tip-modal" style={[glassSurface(theme, 28), { padding: 16, maxHeight, overflow: "hidden" }]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", fontSize: 18 }}>{room.t("support")}</Text>
        <CloseButton theme={theme} onPress={onClose} label={room.t("close")} />
      </View>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10 }}>
        <Text style={{ color: COZY_DOCK_THEME.textMuted }}>{room.t("supportBody")}</Text>
        {options.includes("kofi") ? action("tip-kofi", room.t("kofi"), () => Linking.openURL(config.kofiUrl!)) : null}
        {options.includes("bmc") ? action("tip-bmc", room.t("bmc"), () => Linking.openURL(config.bmcUrl!)) : null}
        {options.includes("sol")
          ? action("tip-sol-copy", copied === "sol" ? room.t("copiedSol") : room.t("copySol"), () => copy("sol", config.solAddress!))
          : null}
        {options.some((option) => option.startsWith("binance")) ? (
          <View testID="tip-binance" style={{ gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: COZY_DOCK_THEME.borderBronze }}>
            <Text style={{ color: theme.accent, fontWeight: "700" }}>{room.t("binance")}</Text>
            {config.binanceReceive ? (
              <>
                {copyRow("binanceLink", "tip-binance-link", room.t("binanceLink"), config.binanceReceive.link, config.binanceReceive.link)}
                <View style={{ alignSelf: "center", padding: 8, backgroundColor: "#FFFFFF" }}>
                  <img
                    data-testid="tip-binance-qr"
                    src={config.binanceReceive.qr}
                    alt={room.t("binanceQrAlt")}
                    width={qrSize}
                    height={qrSize}
                    style={{ display: "block", imageRendering: "pixelated" }}
                  />
                </View>
                <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 11, textAlign: "center" }}>{room.t("binanceScan")}</Text>
              </>
            ) : null}
            {options.includes("binancePay")
              ? copyRow("binancePay", "tip-binance-pay", room.t("binancePayId"), config.binancePayId!)
              : null}
            {options.includes("binanceWallet")
              ? copyRow(
                  "binanceWallet",
                  "tip-binance-wallet",
                  config.binanceWalletNetwork
                    ? `${room.t("walletAddress")} · ${room.t("network")}: ${config.binanceWalletNetwork}`
                    : room.t("walletAddress"),
                  config.binanceWalletAddress!,
                )
              : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const button = {
  minHeight: 44,
  borderRadius: 999,
  alignItems: "center" as const,
  justifyContent: "center" as const,
};
