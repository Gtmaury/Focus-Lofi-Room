import type { TipConfig } from "./types";

export interface TipEnv {
  EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS?: string;
  EXPO_PUBLIC_KOFI_URL?: string;
  EXPO_PUBLIC_BMC_URL?: string;
  EXPO_PUBLIC_SOL_TIP_ADDRESS?: string;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function isTipsEnabled(flag: string | undefined): boolean {
  if (flag == null || flag === "") return true;
  return flag.toLowerCase() !== "false" && flag !== "0";
}

export function resolveTipConfig(env: TipEnv): TipConfig {
  const enabled = isTipsEnabled(env.EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS);
  if (!enabled) {
    return { enabled: false };
  }
  return {
    enabled: true,
    kofiUrl: clean(env.EXPO_PUBLIC_KOFI_URL),
    bmcUrl: clean(env.EXPO_PUBLIC_BMC_URL),
    solAddress: clean(env.EXPO_PUBLIC_SOL_TIP_ADDRESS),
  };
}

export function visibleTipOptions(config: TipConfig): Array<"kofi" | "bmc" | "sol"> {
  if (!config.enabled) return [];
  const options: Array<"kofi" | "bmc" | "sol"> = [];
  if (config.kofiUrl) options.push("kofi");
  if (config.bmcUrl) options.push("bmc");
  if (config.solAddress) options.push("sol");
  return options;
}

export function shouldShowTipButton(config: TipConfig): boolean {
  return config.enabled && visibleTipOptions(config).length > 0;
}
