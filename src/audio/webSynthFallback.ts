import type { AudioTrackId } from "@/domain/types";

type SynthHandle = {
  stop: () => void;
  setVolume: (volume: number) => void;
};

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  return new Ctor();
}

let sharedContext: AudioContext | null = null;

function context(): AudioContext | null {
  if (!sharedContext) sharedContext = getAudioContext();
  return sharedContext;
}

function makeNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = 0.98 * last + 0.02 * white;
    data[i] = last;
  }
  return buffer;
}

export function startSynthTrack(id: AudioTrackId, volume: number): SynthHandle | null {
  const ctx = context();
  if (!ctx) return null;
  void ctx.resume();

  const gain = ctx.createGain();
  gain.gain.value = volume;
  gain.connect(ctx.destination);

  const nodes: AudioNode[] = [gain];
  const timers: number[] = [];

  if (id === "lofi") {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 220;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    osc.connect(filter);
    filter.connect(gain);
    osc.start();
    nodes.push(osc, filter);
  } else {
    const source = ctx.createBufferSource();
    source.buffer = makeNoiseBuffer(ctx, id === "vinyl" ? 1 : 2);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = id === "rain" ? "highpass" : id === "fireplace" || id === "cafe" ? "lowpass" : "bandpass";
    filter.frequency.value = id === "rain" ? 800 : id === "fireplace" ? 400 : id === "cafe" ? 900 : 1800;
    source.connect(filter);
    filter.connect(gain);
    source.start();
    nodes.push(source, filter);

    if (id === "vinyl") {
      const crackle = () => {
        const osc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        osc.frequency.value = 1800 + Math.random() * 1400;
        clickGain.gain.value = 0.12;
        osc.connect(clickGain);
        clickGain.connect(gain);
        osc.start();
        osc.stop(ctx.currentTime + 0.03);
      };
      const interval = window.setInterval(crackle, 240);
      timers.push(interval);
    }
  }

  return {
    setVolume(next) {
      gain.gain.value = next;
    },
    stop() {
      timers.forEach((timer) => window.clearInterval(timer));
      nodes.forEach((node) => {
        try {
          if ("stop" in node && typeof node.stop === "function") {
            node.stop();
          }
          node.disconnect();
        } catch {
          // already stopped
        }
      });
    },
  };
}

export function playSynthChime(): void {
  const ctx = context();
  if (!ctx) return;
  void ctx.resume();
  [523.25, 659.25, 783.99].forEach((freq, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const start = ctx.currentTime + index * 0.12;
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
    osc.start(start);
    osc.stop(start + 1);
  });
}
