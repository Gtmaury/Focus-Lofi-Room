export const SCENE_FADE_MS = 360;

export type SceneTransitionState<T> = { current: T; previous: T | null; visible: boolean };

export type TransitionClock = {
  /** Runs after the next paint and returns a cancel function. */
  frame: (callback: () => void) => () => void;
  delay: (callback: () => void, ms: number) => () => void;
};

const browserClock: TransitionClock = {
  frame: (callback) => {
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(callback);
    });
    return () => cancelAnimationFrame(id);
  },
  delay: (callback, ms) => {
    const id = setTimeout(callback, ms);
    return () => clearTimeout(id);
  },
};

/**
 * Cross-fade between wallpapers. Pending work is only cancelled by a newer scene or unmount, never
 * by the state updates the transition itself makes, so the new scene always ends fully visible.
 */
export function createSceneTransition<T extends { id: string }>(
  initial: T,
  onChange: (state: SceneTransitionState<T>) => void,
  clock: TransitionClock = browserClock,
) {
  let state: SceneTransitionState<T> = { current: initial, previous: null, visible: true };
  let pending: Array<() => void> = [];

  const cancel = () => {
    pending.forEach((stop) => stop());
    pending = [];
  };
  const emit = (next: SceneTransitionState<T>) => {
    state = next;
    onChange(next);
  };

  return {
    show(scene: T, reducedMotion: boolean) {
      if (scene.id === state.current.id) return;
      cancel();
      if (reducedMotion) {
        emit({ current: scene, previous: null, visible: true });
        return;
      }
      emit({ current: scene, previous: state.current, visible: false });
      pending = [
        clock.frame(() => emit({ ...state, visible: true })),
        // Also forces visibility when frames are not being produced.
        clock.delay(() => emit({ current: state.current, previous: null, visible: true }), SCENE_FADE_MS),
      ];
    },
    dispose: cancel,
  };
}
