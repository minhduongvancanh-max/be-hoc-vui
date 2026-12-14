const SOUND_KEY = 'behocvui_sound_enabled';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = localStorage.getItem(SOUND_KEY);
  return saved === null ? true : saved === 'true';
}

export function setSoundEnabled(enabled: boolean) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_KEY, String(enabled));
}

function playTone(freq: number, duration: number, startOffset = 0, type: OscillatorType = 'sine', gainVal = 0.14) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playClickSound() {
  if (!isSoundEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  // Cute Candy-Crush style bubbly pop (pitch sweeps up quickly)
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.065);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}

export function playCorrectSound() {
  if (!isSoundEnabled()) return;
  playTone(587.33, 0.12, 0, 'triangle', 0.16); // D5
  playTone(880.0, 0.2, 0.09, 'triangle', 0.16); // A5
}

export function playWrongSound() {
  if (!isSoundEnabled()) return;
  playTone(260, 0.16, 0, 'sine', 0.12);
  playTone(210, 0.2, 0.1, 'sine', 0.1);
}

export function unlockAudio() {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore audio unlock errors on restricted devices
  }
}

export function playPopSound(step = 1) {
  if (!isSoundEnabled()) return;
  const baseFreq = 420 + Math.min(8, Math.max(0, step - 1)) * 55;
  playTone(baseFreq, 0.09, 0, 'sine', 0.16);
  playTone(baseFreq * 1.35, 0.08, 0.04, 'triangle', 0.12);
}

export function playBasketDropSound() {
  if (!isSoundEnabled()) return;
  playTone(330, 0.09, 0, 'triangle', 0.16);
  playTone(495, 0.14, 0.06, 'sine', 0.15);
}

export function playSliceSound() {
  if (!isSoundEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(920, now);
  osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.16);
}

export function playBalanceChime() {
  if (!isSoundEnabled()) return;
  playTone(587.33, 0.14, 0, 'triangle', 0.16);
  playTone(783.99, 0.16, 0.1, 'triangle', 0.16);
  playTone(1174.66, 0.28, 0.2, 'sine', 0.17);
}

export function playGentleBoong() {
  if (!isSoundEnabled()) return;
  playTone(320, 0.18, 0, 'sine', 0.11);
  playTone(290, 0.22, 0.12, 'sine', 0.09);
}

export function playSuccessFanfare() {
  if (!isSoundEnabled()) return;
  playTone(523.25, 0.14, 0, 'triangle', 0.15); // C5
  playTone(659.25, 0.14, 0.12, 'triangle', 0.15); // E5
  playTone(783.99, 0.14, 0.24, 'triangle', 0.15); // G5
  playTone(1046.5, 0.32, 0.36, 'triangle', 0.18); // C6
}
