import type { TimerMode, TimerPhase, TimerPreset, TimerState } from "./types";

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 180;

export const PRESET_DURATIONS: Record<Exclude<TimerPreset, "custom">, { focus: number; break: number }> = {
  "25/5": { focus: 25, break: 5 },
  "15/3": { focus: 15, break: 3 },
  "50/10": { focus: 50, break: 10 },
};

export function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) return MIN_MINUTES;
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(value)));
}

export function phaseDurationMs(state: Pick<TimerState, "phase" | "focusMinutes" | "breakMinutes">): number {
  const minutes = state.phase === "focus" ? state.focusMinutes : state.breakMinutes;
  return clampMinutes(minutes) * 60_000;
}

export function createTimerState(partial?: Partial<TimerState>): TimerState {
  const preset = partial?.preset ?? "25/5";
  const defaults = preset === "custom" ? { focus: 25, break: 5 } : PRESET_DURATIONS[preset];
  const focusMinutes = clampMinutes(partial?.focusMinutes ?? defaults.focus);
  const breakMinutes = clampMinutes(partial?.breakMinutes ?? defaults.break);
  const phase = partial?.phase ?? "focus";
  const remainingMs =
    partial?.remainingMs ?? (phase === "focus" ? focusMinutes : breakMinutes) * 60_000;

  return {
    phase,
    preset,
    focusMinutes,
    breakMinutes,
    status: partial?.status ?? "idle",
    targetEndTimestamp: partial?.targetEndTimestamp ?? null,
    remainingMs,
    completedFocusSessions: partial?.completedFocusSessions ?? 0,
  };
}

/** Wall-clock remaining time. Never depends on interval tick counts. */
export function remainingMsAt(state: TimerState, now: number): number {
  if (state.status === "running" && state.targetEndTimestamp != null) {
    return Math.max(0, state.targetEndTimestamp - now);
  }
  return Math.max(0, state.remainingMs);
}

export function formatTimerDisplay(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function applyPreset(state: TimerState, preset: TimerPreset): TimerState {  if (preset === "custom") {
    return createTimerState({
      ...state,
      preset: "custom",
      status: "idle",
      targetEndTimestamp: null,
      remainingMs: (state.phase === "focus" ? state.focusMinutes : state.breakMinutes) * 60_000,
    });
  }
  const durations = PRESET_DURATIONS[preset];
  return createTimerState({
    preset,
    focusMinutes: durations.focus,
    breakMinutes: durations.break,
    phase: "focus",
    completedFocusSessions: state.completedFocusSessions,
  });
}

export function applyCustomDurations(state: TimerState, focusMinutes: number, breakMinutes: number): TimerState {
  const focus = clampMinutes(focusMinutes);
  const brk = clampMinutes(breakMinutes);
  return createTimerState({
    ...state,
    preset: "custom",
    focusMinutes: focus,
    breakMinutes: brk,
    status: "idle",
    targetEndTimestamp: null,
    remainingMs: (state.phase === "focus" ? focus : brk) * 60_000,
  });
}

export function startTimer(state: TimerState, now: number): TimerState {
  const remaining = remainingMsAt(state, now) || phaseDurationMs(state);
  return {
    ...state,
    status: "running",
    remainingMs: remaining,
    targetEndTimestamp: now + remaining,
  };
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.status !== "running") return state;
  return {
    ...state,
    status: "paused",
    remainingMs: remainingMsAt(state, now),
    targetEndTimestamp: null,
  };
}

export function resetTimer(state: TimerState): TimerState {
  return {
    ...state,
    status: "idle",
    targetEndTimestamp: null,
    remainingMs: phaseDurationMs(state),
  };
}

export function skipPhase(state: TimerState): TimerState {
  const nextPhase: TimerPhase = state.phase === "focus" ? "break" : "focus";
  const next: TimerState = {
    ...state,
    phase: nextPhase,
    status: "idle",
    targetEndTimestamp: null,
    remainingMs: 0,
  };
  return {
    ...next,
    remainingMs: phaseDurationMs(next),
  };
}

export interface TickResult {
  state: TimerState;
  completed: boolean;
  completedPhase: TimerPhase | null;
}

export function tickTimer(state: TimerState, now: number): TickResult {
  if (state.status !== "running" || state.targetEndTimestamp == null) {
    return { state: { ...state, remainingMs: remainingMsAt(state, now) }, completed: false, completedPhase: null };
  }

  const remaining = remainingMsAt(state, now);
  if (remaining > 0) {
    return {
      state: { ...state, remainingMs: remaining },
      completed: false,
      completedPhase: null,
    };
  }

  const completedPhase = state.phase;
  const completedFocusSessions =
    completedPhase === "focus" ? state.completedFocusSessions + 1 : state.completedFocusSessions;
  const nextPhase: TimerPhase = completedPhase === "focus" ? "break" : "focus";
  const transitioned: TimerState = {
    ...state,
    phase: nextPhase,
    status: "idle",
    targetEndTimestamp: null,
    remainingMs: 0,
    completedFocusSessions,
  };

  return {
    state: {
      ...transitioned,
      remainingMs: phaseDurationMs(transitioned),
    },
    completed: true,
    completedPhase,
  };
}

export function hydrateTimer(state: TimerState, now: number): TickResult {
  if (state.status === "running") {
    return tickTimer(state, now);
  }
  // A stale or sub-second snapshot would flash 00:01 before resetting, so restore a full phase.
  const remaining = state.remainingMs;
  if (!Number.isFinite(remaining) || remaining <= 1000) {
    return { state: { ...state, remainingMs: phaseDurationMs(state) }, completed: false, completedPhase: null };
  }
  return { state, completed: false, completedPhase: null };
}

/** A persisted snapshot that is idle/paused with a sub-second remainder is not worth restoring. */
export function shouldIgnoreHydratedTimer(
  raw: Partial<TimerState> | null | undefined,
  interacted: boolean,
): boolean {
  if (interacted) return true;
  if (!raw) return false;
  if (raw.status === "running") return false;
  const remaining = raw.remainingMs;
  return !Number.isFinite(remaining as number) || (remaining as number) <= 1000;
}

export const TIMER_MODES: Record<TimerMode, { preset: TimerPreset; focus: number; break: number }> = {
  focus: { preset: "25/5", focus: 25, break: 5 },
  short: { preset: "15/3", focus: 15, break: 3 },
  long: { preset: "50/10", focus: 50, break: 10 },
};

export function timerModeOf(state: Pick<TimerState, "preset" | "focusMinutes">): TimerMode {
  if (state.preset === "15/3") return "short";
  if (state.preset === "50/10") return "long";
  if (state.preset === "custom") return "focus";
  return "focus";
}

export function applyMode(state: TimerState, mode: TimerMode): TimerState {
  const target = TIMER_MODES[mode];
  if (state.preset === target.preset && state.focusMinutes === target.focus && state.breakMinutes === target.break) {
    return state;
  }
  return applyPreset(state, target.preset);
}
