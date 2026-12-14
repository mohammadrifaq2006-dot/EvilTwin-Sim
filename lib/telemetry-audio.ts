// Subtle Web Audio API telemetry synth cues for EvilTwin-Sim (opt-in / muteable)

export type TelemetryCueType = "recon" | "deauth" | "rogue" | "portal" | "harvest" | "blocked" | "toggle";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playTelemetryCue(cue: TelemetryCueType, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playTone = (
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = "sine",
    gainPeak = 0.035,
    endFreq?: number
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + duration);
    }

    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.linearRampToValueAtTime(gainPeak, now + startOffset + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.01);
  };

  switch (cue) {
    case "recon":
      playTone(880, 0, 0.09, "sine", 0.025, 1180);
      break;
    case "deauth":
      playTone(320, 0, 0.07, "sawtooth", 0.028, 180);
      playTone(300, 0.09, 0.07, "sawtooth", 0.024, 160);
      break;
    case "rogue":
      playTone(440, 0, 0.14, "triangle", 0.03, 660);
      break;
    case "portal":
      playTone(587, 0, 0.08, "sine", 0.025);
      playTone(740, 0.09, 0.11, "sine", 0.025);
      break;
    case "harvest":
      playTone(523.25, 0, 0.08, "triangle", 0.03);
      playTone(392.0, 0.09, 0.16, "triangle", 0.03);
      break;
    case "blocked":
      playTone(659.25, 0, 0.07, "sine", 0.03);
      playTone(987.77, 0.08, 0.14, "sine", 0.03);
      break;
    case "toggle":
      playTone(720, 0, 0.045, "sine", 0.018);
      break;
  }
}
