let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let soundEnabled = true;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = ctx.sampleRate * 1.6;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Soft pink-ish blend for natural pyrotechnic airiness
    lastOut = (lastOut + 0.08 * white) / 1.08;
    data[i] = white * 0.55 + lastOut * 1.6;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function isFireworksSoundEnabled(): boolean {
  return soundEnabled;
}

export function setFireworksSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  if (enabled) {
    getContext();
  }
}

export function unlockFireworksAudio(): void {
  if (!soundEnabled) return;
  getContext();
}

/**
 * Filtered ascending noise sweep emulating a waterfront firework rocket launch.
 */
export function playFireworkLaunch(): void {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(520, now);
  filter.frequency.exponentialRampToValueAtTime(2400, now + 0.48);
  filter.Q.value = 2.4;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.09);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + 0.65);
}

/**
 * Deep sub-bass thump + warm air punch + delicate sparkle crackle burst.
 */
export function playFireworkBoom(intensity = 1): void {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const vol = Math.min(1.25, Math.max(0.45, intensity));

  // Sub-bass harbor boom
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(112, now);
  osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.22 * vol, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.66);

  // Air punch noise burst
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1200, now);
  lp.frequency.exponentialRampToValueAtTime(180, now + 0.72);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.16 * vol, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

  noise.connect(lp);
  lp.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.9);

  // Subtle crackle embers (2-3 crisp high-passed snaps)
  const crackles = 3;
  for (let i = 0; i < crackles; i++) {
    const t = now + 0.14 + Math.random() * 0.42;
    const cSrc = ctx.createBufferSource();
    cSrc.buffer = getNoiseBuffer(ctx);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2800 + Math.random() * 1800;

    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.001, t);
    cGain.gain.linearRampToValueAtTime(0.042 * vol, t + 0.008);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    cSrc.connect(hp);
    hp.connect(cGain);
    cGain.connect(ctx.destination);
    cSrc.start(t);
    cSrc.stop(t + 0.11);
  }
}

/**
 * Subtle resonant pulse accompanying a user-triggered synchronized volley & ocean shockwave.
 */
export function playGrandVolleyChime(): void {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const freqs = [293.66, 440, 587.33]; // D major/fifth luxury shimmer
  for (let i = 0; i < freqs.length; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqs[i], now + i * 0.045);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now + i * 0.045);
    g.gain.linearRampToValueAtTime(0.022, now + i * 0.045 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.045 + 1.15);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.045);
    osc.stop(now + i * 0.045 + 1.2);
  }
}

/**
 * 2-second rising whistling golden flare buildup for the choreographed Grand Finale intro.
 */
export function playFlareWhistle(): void {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(1680, now + 1.75);
  osc.frequency.exponentialRampToValueAtTime(920, now + 1.98);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.042, now + 0.25);
  g.gain.linearRampToValueAtTime(0.055, now + 1.6);
  g.gain.exponentialRampToValueAtTime(0.001, now + 2.02);

  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 2.06);

  // Airy hiss layer
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(700, now);
  bp.frequency.exponentialRampToValueAtTime(3200, now + 1.85);
  bp.Q.value = 3.2;

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.001, now);
  nGain.gain.linearRampToValueAtTime(0.032, now + 0.4);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.98);

  src.connect(bp);
  bp.connect(nGain);
  nGain.connect(ctx.destination);
  src.start(now);
  src.stop(now + 2.04);
}

/**
 * Colossal 2-second detonation bass shockwave + shimmering white-diamond crackle cascade.
 */
export function playGrandDetonation(): void {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return;

  playFireworkBoom(1.35);

  const now = ctx.currentTime;
  // Secondary deep harbor sub rumble
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(68, now);
  sub.frequency.exponentialRampToValueAtTime(22, now + 1.15);

  const sg = ctx.createGain();
  sg.gain.setValueAtTime(0.24, now);
  sg.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

  sub.connect(sg);
  sg.connect(ctx.destination);
  sub.start(now);
  sub.stop(now + 1.3);

  // Sparkle crackle cascade
  for (let i = 0; i < 6; i++) {
    const t = now + 0.18 + i * 0.13 + Math.random() * 0.08;
    const cSrc = ctx.createBufferSource();
    cSrc.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3100 + Math.random() * 2000;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, t);
    cg.gain.linearRampToValueAtTime(0.048, t + 0.01);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    cSrc.connect(hp);
    hp.connect(cg);
    cg.connect(ctx.destination);
    cSrc.start(t);
    cSrc.stop(t + 0.12);
  }
}
