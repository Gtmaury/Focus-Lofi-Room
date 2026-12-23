import { describe, expect, it } from "vitest";

import {
  applyCustomDurations,
  applyMode,
  applyPreset,
  createTimerState,
  hydrateTimer,
  pauseTimer,
  remainingMsAt,
  resetTimer,
  shouldIgnoreHydratedTimer,
  skipPhase,
  startTimer,
  tickTimer,
  timerModeOf,
} from "../src/domain/timer";

describe("drift-free Pomodoro timer", () => {
  it("uses wall-clock remaining time instead of tick counts", () => {
    const startAt = 1_000_000;
    const running = startTimer(createTimerState({ preset: "25/5" }), startAt);
    expect(running.targetEndTimestamp).toBe(startAt + 25 * 60_000);

    const later = remainingMsAt(running, startAt + 15_000);
    expect(later).toBe(25 * 60_000 - 15_000);

    const throttled = tickTimer(running, startAt + 15_400);
    expect(throttled.state.remainingMs).toBe(25 * 60_000 - 15_400);
    expect(Math.abs(throttled.state.remainingMs - (running.targetEndTimestamp! - (startAt + 15_400)))).toBeLessThanOrEqual(1000);
  });

  it("supports 25/5, 50/10, and custom 1/1 durations", () => {
    expect(createTimerState({ preset: "25/5" }).focusMinutes).toBe(25);
    expect(applyPreset(createTimerState(), "50/10").breakMinutes).toBe(10);
    const custom = applyCustomDurations(createTimerState(), 1, 1);
    expect(custom.preset).toBe("custom");
    expect(custom.focusMinutes).toBe(1);
    expect(custom.breakMinutes).toBe(1);
    expect(custom.remainingMs).toBe(60_000);
  });

  it("starts, pauses, resumes, resets, and skips", () => {
    const t0 = 5_000;
    let state = startTimer(createTimerState(), t0);
    expect(state.status).toBe("running");

    state = pauseTimer(state, t0 + 4_000);
    expect(state.status).toBe("paused");
    expect(state.remainingMs).toBe(25 * 60_000 - 4_000);
    expect(state.targetEndTimestamp).toBeNull();

    state = startTimer(state, t0 + 10_000);
    expect(state.targetEndTimestamp).toBe(t0 + 10_000 + (25 * 60_000 - 4_000));

    state = resetTimer(state);
    expect(state.status).toBe("idle");
    expect(state.remainingMs).toBe(25 * 60_000);

    state = skipPhase(state);
    expect(state.phase).toBe("break");
    expect(state.remainingMs).toBe(5 * 60_000);
  });

  it("increments completedFocusSessions and transitions to break at 00:00", () => {    const t0 = 10_000;
    const running = startTimer(applyCustomDurations(createTimerState(), 1, 1), t0);
    const done = tickTimer(running, t0 + 60_000);
    expect(done.completed).toBe(true);
    expect(done.completedPhase).toBe("focus");
    expect(done.state.completedFocusSessions).toBe(1);
    expect(done.state.phase).toBe("break");
    expect(done.state.status).toBe("idle");
    expect(done.state.remainingMs).toBe(60_000);
  });

  it("maps the Focus, Short, and Long segments onto the timer presets", () => {    const focus = applyMode(createTimerState(), "focus");
    expect(timerModeOf(focus)).toBe("focus");
    expect(focus.focusMinutes).toBe(25);

    const short = applyMode(focus, "short");
    expect(timerModeOf(short)).toBe("short");
    expect(short.focusMinutes).toBe(15);
    expect(short.breakMinutes).toBe(3);

    const long = applyMode(short, "long");
    expect(timerModeOf(long)).toBe("long");
    expect(long.focusMinutes).toBe(50);
    expect(long.breakMinutes).toBe(10);

    const custom = applyCustomDurations(long, 30, 7);
    expect(timerModeOf(custom)).toBe("focus");
    expect(applyMode(custom, "long").focusMinutes).toBe(50);
  });

  it("skips from focus to break and back with the full phase duration", () => {
    const running = startTimer(createTimerState(), 1_000);
    const skipped = skipPhase(running);
    expect(skipped.phase).toBe("break");
    expect(skipped.status).toBe("idle");
    expect(skipped.remainingMs).toBe(5 * 60_000);
    const back = skipPhase(skipped);
    expect(back.phase).toBe("focus");
    expect(back.remainingMs).toBe(25 * 60_000);
  });

  it("applies the 15/3 short preset with a 15 minute focus phase", () => {
    const short = applyPreset(createTimerState(), "15/3");
    expect(short.focusMinutes).toBe(15);
    expect(short.breakMinutes).toBe(3);
    expect(short.remainingMs).toBe(15 * 60_000);
    expect(timerModeOf(short)).toBe("short");
  });
});

describe("timer hydration hardening", () => {
  it("resets a stale idle snapshot with a sub-second remainder to the full phase", () => {
    const restored = hydrateTimer(createTimerState({ status: "idle", remainingMs: 500 }), 10_000);
    expect(restored.state.remainingMs).toBe(25 * 60_000);
    expect(restored.state.status).toBe("idle");
    expect(shouldIgnoreHydratedTimer({ status: "idle", remainingMs: 500 }, false)).toBe(true);
  });

  it("resets NaN and negative remainders instead of flashing 00:01", () => {
    const nan = hydrateTimer(createTimerState({ status: "paused", remainingMs: Number.NaN }), 10_000);
    expect(nan.state.remainingMs).toBe(25 * 60_000);
    const negative = hydrateTimer(createTimerState({ status: "paused", remainingMs: -4_000 }), 10_000);
    expect(negative.state.remainingMs).toBe(25 * 60_000);
    expect(shouldIgnoreHydratedTimer({ status: "paused", remainingMs: Number.NaN }, false)).toBe(true);
  });

  it("keeps a healthy paused snapshot so the session resumes where it stopped", () => {
    const restored = hydrateTimer(createTimerState({ status: "paused", remainingMs: 90_000 }), 10_000);
    expect(restored.state.remainingMs).toBe(90_000);
    expect(shouldIgnoreHydratedTimer({ status: "paused", remainingMs: 90_000 }, false)).toBe(false);
  });

  it("ignores a late hydrated snapshot after the user already pressed Start", () => {
    const snapshot = { status: "idle" as const, remainingMs: 25 * 60_000 };
    expect(shouldIgnoreHydratedTimer(snapshot, true)).toBe(true);
    const started = startTimer(createTimerState(), 5_000);
    expect(remainingMsAt(started, 5_500)).toBeGreaterThan(25 * 60_000 - 1_000);
  });

  it("still restores a running session from storage", () => {
    const running = startTimer(createTimerState(), 1_000);
    const restored = hydrateTimer(running, 11_000);
    expect(restored.state.status).toBe("running");
    expect(restored.state.remainingMs).toBe(25 * 60_000 - 10_000);
    expect(shouldIgnoreHydratedTimer({ status: "running", remainingMs: 1_490_000 }, false)).toBe(false);
  });
});
