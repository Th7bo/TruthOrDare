'use client';
// Tiny square-wave synth, so there are no audio files to load.
import { muted } from './store.ts';

let ctx: AudioContext | undefined;
if (typeof window !== 'undefined') {
  // Browsers only allow audio after a tap.
  addEventListener('pointerdown', () => {
    if (muted.get()) return;
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
    } catch { /* no audio on this device */ }
  });
}

function tone(from: number, to: number, seconds: number, gain: number, delay = 0) {
  if (!ctx) return;
  const at = ctx.currentTime + delay;
  const osc = new OscillatorNode(ctx, { type: 'square', frequency: from });
  const vol = new GainNode(ctx, { gain: 0 });
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  vol.gain.setValueAtTime(gain, at);
  vol.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  osc.connect(vol).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + seconds);
}
const SOUNDS = {
  click: () => tone(320, 240, 0.05, 0.04),
  deal: () => [330, 440, 660].forEach((f, i) => tone(f, f * 1.1, 0.07, 0.05, i * 0.06)),
  tick: () => tone(900, 700, 0.04, 0.04),
  buzzer: () => { tone(170, 90, 0.5, 0.1); tone(120, 70, 0.6, 0.08, 0.1); },
  reveal: () => [392, 523].forEach((f, i) => tone(f, f, 0.12, 0.05, i * 0.1)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 0.05, i * 0.12)),
};
export const play = (name: keyof typeof SOUNDS) => { if (!muted.get() && ctx?.state === 'running') SOUNDS[name](); };
