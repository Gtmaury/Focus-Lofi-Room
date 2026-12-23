import type { BinanceReceive, TipConfig, TipOption } from "./types";

export interface TipEnv {
  EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS?: string;
  EXPO_PUBLIC_KOFI_URL?: string;
  EXPO_PUBLIC_BMC_URL?: string;
  EXPO_PUBLIC_SOL_TIP_ADDRESS?: string;
  EXPO_PUBLIC_BINANCE_PAY_ID?: string;
  EXPO_PUBLIC_BINANCE_WALLET_ADDRESS?: string;
  EXPO_PUBLIC_BINANCE_WALLET_NETWORK?: string;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function isTipsEnabled(flag: string | undefined): boolean {
  if (flag == null || flag === "") return true;
  return flag.toLowerCase() !== "false" && flag !== "0";
}

export function resolveTipConfig(env: TipEnv, binanceReceive?: BinanceReceive): TipConfig {
  const enabled = isTipsEnabled(env.EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS);
  if (!enabled) {
    return { enabled: false };
  }
  return {
    enabled: true,
    kofiUrl: clean(env.EXPO_PUBLIC_KOFI_URL),
    bmcUrl: clean(env.EXPO_PUBLIC_BMC_URL),
    solAddress: clean(env.EXPO_PUBLIC_SOL_TIP_ADDRESS),
    binancePayId: clean(env.EXPO_PUBLIC_BINANCE_PAY_ID),
    binanceWalletAddress: clean(env.EXPO_PUBLIC_BINANCE_WALLET_ADDRESS),
    binanceWalletNetwork: clean(env.EXPO_PUBLIC_BINANCE_WALLET_NETWORK),
    binanceReceive,
  };
}

export function visibleTipOptions(config: TipConfig): TipOption[] {
  if (!config.enabled) return [];
  const options: TipOption[] = [];
  if (config.kofiUrl) options.push("kofi");
  if (config.bmcUrl) options.push("bmc");
  if (config.solAddress) options.push("sol");
  if (config.binanceReceive) options.push("binanceLink");
  if (config.binancePayId) options.push("binancePay");
  if (config.binanceWalletAddress) options.push("binanceWallet");
  return options;
}

export function shouldShowTipButton(config: TipConfig): boolean {
  return config.enabled && visibleTipOptions(config).length > 0;
}
