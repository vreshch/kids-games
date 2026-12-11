import { declareAudioSession } from '@/lib/audio-session';

let context: AudioContext | null = null;

function getContext() {
  if (!context) {
    declareAudioSession('playback');
    context = new AudioContext();
  }
  void context.resume();
  return context;
}

export const unlockCbnAudio = () => void getContext();

function tone(type: OscillatorType, from: number, to: number, len: number, at = 0) {
  const ctx = getContext();
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + len);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.1, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + len);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + len + 0.05);
}

/** A white-noise burst that fades out: the bomb going off. */
export function playBoom() {
  const ctx = getContext();
  const len = 0.9;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = 0.35;
  source.buffer = buffer;
  source.connect(gain).connect(ctx.destination);
  source.start();
  tone('sine', 120, 40, 0.6);
}

export const playDab = () => tone('sine', 660, 990, 0.1);
export const playPick = () => tone('triangle', 520, 700, 0.12);
export const playNope = () => tone('sawtooth', 220, 110, 0.25);
export const playHooray = () =>
  [659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) =>
    tone('triangle', f, f * 1.02, 0.25, i * 0.1)
  );

/** Says a line out loud, so the game works for a child who cannot read yet. */
export function say(text: string) {
  const synth = window.speechSynthesis;
  if (!synth) return;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95;
  utterance.pitch = 1.4;
  synth.speak(utterance);
}
