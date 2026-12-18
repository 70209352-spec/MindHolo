let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!sharedCtx) {
      sharedCtx = new AudioContext();
    }
    if (sharedCtx.state === "suspended") {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08,
  delaySec = 0
): void {
  const ctx = getCtx();
  if (!ctx) return;

  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export const soundFx = {
  click(enabled: boolean) {
    if (!enabled) return;
    playTone(480, 0.07, "triangle", 0.06);
  },
  success(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.12, "sine", 0.08, 0);
    playTone(659.25, 0.16, "sine", 0.08, 0.08);
  },
  error(enabled: boolean) {
    if (!enabled) return;
    playTone(210, 0.18, "sawtooth", 0.05, 0);
  },
  hint(enabled: boolean) {
    if (!enabled) return;
    playTone(740, 0.12, "sine", 0.07, 0);
    playTone(880, 0.16, "sine", 0.07, 0.07);
  },
  victory(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.14, "triangle", 0.09, 0);
    playTone(659.25, 0.14, "triangle", 0.09, 0.1);
    playTone(783.99, 0.24, "triangle", 0.1, 0.2);
    playTone(1046.5, 0.34, "sine", 0.09, 0.32);
  },
  upgrade(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 0.12, "sine", 0.09, 0);
    playTone(880, 0.24, "sine", 0.09, 0.09);
  },
  note(enabled: boolean, index: number) {
    if (!enabled) return;
    const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const freq = scale[Math.abs(index) % scale.length];
    playTone(freq, 0.2, "sine", 0.08, 0);
  },
  shoot(enabled: boolean) {
    if (!enabled) return;
    const ctx = getCtx();
    if (!ctx) return;
    const start = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(760, start);
    osc.frequency.exponentialRampToValueAtTime(220, start + 0.11);
    gain.gain.setValueAtTime(0.09, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.13);
  },
};
