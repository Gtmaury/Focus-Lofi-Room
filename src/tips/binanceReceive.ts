import type { BinanceReceive } from "@/domain/types";

/** Native builds (Play, preview APK) carry no payment link or QR; see binanceReceive.web.ts. */
export const BINANCE_RECEIVE: BinanceReceive | undefined = undefined;
