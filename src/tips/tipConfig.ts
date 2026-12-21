import { resolveTipConfig, type TipEnv } from "@/domain/tips";
import type { TipConfig } from "@/domain/types";

export function readTipEnv(): TipEnv {
  return {
    EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS: process.env.EXPO_PUBLIC_ENABLE_EXTERNAL_TIPS,
    EXPO_PUBLIC_KOFI_URL: process.env.EXPO_PUBLIC_KOFI_URL,
    EXPO_PUBLIC_BMC_URL: process.env.EXPO_PUBLIC_BMC_URL,
    EXPO_PUBLIC_SOL_TIP_ADDRESS: process.env.EXPO_PUBLIC_SOL_TIP_ADDRESS,
  };
}

export function getTipConfig(): TipConfig {
  return resolveTipConfig(readTipEnv());
}
