import type { AudioTrackConfig, MusicMood, SfxCue } from './types';

/**
 * Pure TypeScript procedural audio & SFX synthesizer.
 * Generates 16-bit PCM WAV buffers directly with zero paid APIs or downloads.
 */

const CHORD_PROGRESSIONS: Record<Exclude<MusicMood, 'none'>, number[][]> = {
  uplifting: [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
  ],
  cinematic: [
    [146.83, 220.0, 261.63, 349.23], // Dm7
    [116.54, 174.61, 220.0, 293.66], // Bbmaj7
    [130.81, 196.0, 261.63, 329.63], // C
    [110.0, 164.81, 220.0, 277.18], // A
  ],
  calm: [
    [196.0, 246.94, 293.66, 369.99], // Gmaj7
    [164.81, 196.0, 246.94, 293.66], // Em7
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
    [146.83, 220.0, 293.66, 369.99], // Dmaj7
  ],
  energetic: [
    [220.0, 261.63, 329.63, 440.0], // Am
    [174.61, 220.0, 261.63, 349.23], // F
    [130.81, 196.0, 261.63, 329.63], // C
    [196.0, 246.94, 293.66, 392.0], // G
  ],
  tech: [
    [130.81, 196.0, 233.08, 293.66], // Cm9 feel
    [155.56, 233.08, 293.66, 349.23], // Eb
    [174.61, 207.65, 261.63, 349.23], // Fm
    [146.83, 196.0, 246.94, 293.66], // G/D
  ],
};

function softClip(x: number): number {
  return Math.tanh(x);
}

/** Mixes procedural music bed and timed SFX into stereo Float32 arrays. */
export function synthesizeProjectAudio(
  durationSeconds: number,
  audioConfig: AudioTrackConfig,
  sfx: SfxCue[],
  sampleRate = 44100
): { left: Float32Array; right: Float32Array; sampleRate: number } {
  const totalSamples = Math.max(1, Math.ceil(durationSeconds * sampleRate));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const mood = audioConfig.musicMood;
  const musicVol = Math.max(0, Math.min(1, audioConfig.musicVolume ?? 0.35));
  const master = Math.max(0, Math.min(1.5, audioConfig.masterVolume ?? 0.9));
  const bpm = audioConfig.bpm ?? (mood === 'energetic' ? 122 : mood === 'calm' ? 84 : 104);
  const beatDur = 60 / bpm;
  const barDur = beatDur * 4;

  // 1. Procedural background music bed
  if (mood !== 'none' && musicVol > 0.001) {
    const chords = CHORD_PROGRESSIONS[mood];
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const barIndex = Math.floor(t / barDur);
      const barT = t - barIndex * barDur;
      const chord = chords[barIndex % chords.length];

      // Smooth fade in/out for overall track
      const fadeIn = Math.min(1, t / 0.8);
      const fadeOut = Math.min(1, (durationSeconds - t) / 1.1);
      const envGlobal = Math.max(0, Math.min(fadeIn, fadeOut));

      // Warm pad chord envelope
      const padEnv = Math.min(1, barT / 0.35) * Math.min(1, (barDur - barT) / 0.45);
      let padL = 0;
      let padR = 0;
      for (let c = 0; c < chord.length; c++) {
        const freq = chord[c];
        const detune = (c % 2 === 0 ? 1 : -1) * 0.0022;
        const v1 = Math.sin(2 * Math.PI * freq * (1 + detune) * t);
        const v2 = Math.sin(2 * Math.PI * freq * (1 - detune) * t) * 0.45;
        const pan = c / Math.max(1, chord.length - 1);
        padL += (v1 + v2) * (1 - pan * 0.35);
        padR += (v1 + v2) * (0.65 + pan * 0.35);
      }
      padL = (padL / chord.length) * 0.24 * padEnv;
      padR = (padR / chord.length) * 0.24 * padEnv;

      // Subtle warm bass root note
      const rootFreq = chord[0] * 0.5;
      const bass = Math.sin(2 * Math.PI * rootFreq * t) * 0.14 * padEnv;

      // Gentle rhythmic pulse / kick for non-calm moods
      let pulse = 0;
      if (mood !== 'calm') {
        const beatT = t % beatDur;
        const kickEnv = Math.exp(-beatT * 14);
        const kickFreq = 58 + 75 * Math.exp(-beatT * 28);
        pulse = Math.sin(2 * Math.PI * kickFreq * beatT) * kickEnv * (mood === 'energetic' ? 0.22 : 0.12);
      }

      // Light arpeggio sparkle
      let arp = 0;
      if (mood === 'uplifting' || mood === 'tech' || mood === 'energetic') {
        const stepDur = beatDur * 0.5;
        const stepIdx = Math.floor(t / stepDur);
        const stepT = t - stepIdx * stepDur;
        const note = chord[stepIdx % chord.length] * 2;
        arp = Math.sin(2 * Math.PI * note * stepT) * Math.exp(-stepT * 11) * 0.08;
      }

      left[i] += (padL + bass + pulse + arp * 0.9) * musicVol * envGlobal;
      right[i] += (padR + bass + pulse + arp * 1.1) * musicVol * envGlobal;
    }
  }

  // 2. Timed sound effects (SFX)
  for (const cue of sfx) {
    const startIdx = Math.floor(cue.at * sampleRate);
    if (startIdx >= totalSamples) continue;
    const vol = Math.max(0, Math.min(1, cue.volume ?? 0.55));
    const pitch = cue.pitch ?? 1;

    if (cue.kind === 'chime') {
      const dur = 0.65;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const t = j / sampleRate;
        const env = Math.exp(-t * 6.5);
        const s =
          (Math.sin(2 * Math.PI * 523.25 * pitch * t) +
            0.55 * Math.sin(2 * Math.PI * 783.99 * pitch * t) +
            0.3 * Math.sin(2 * Math.PI * 1046.5 * pitch * t)) *
          env *
          vol *
          0.22;
        left[startIdx + j] += s;
        right[startIdx + j] += s * 0.95;
      }
    } else if (cue.kind === 'whoosh') {
      const dur = 0.42;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      let seed = 1337;
      let prev = 0;
      for (let j = 0; j < len; j++) {
        const u = j / len;
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = (seed / 4294967296) * 2 - 1;
        const cutoff = 0.04 + Math.sin(u * Math.PI) * 0.35;
        prev = prev + cutoff * (white - prev);
        const env = Math.sin(u * Math.PI);
        const s = prev * env * vol * 0.38;
        left[startIdx + j] += s * (1 - u * 0.4);
        right[startIdx + j] += s * (0.6 + u * 0.4);
      }
    } else if (cue.kind === 'pop') {
      const dur = 0.14;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const t = j / sampleRate;
        const freq = (190 + 260 * Math.exp(-t * 32)) * pitch;
        const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 28) * vol * 0.35;
        left[startIdx + j] += s;
        right[startIdx + j] += s;
      }
    } else if (cue.kind === 'impact') {
      const dur = 0.55;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const t = j / sampleRate;
        const freq = (48 + 110 * Math.exp(-t * 16)) * pitch;
        const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 6.8) * vol * 0.45;
        left[startIdx + j] += s;
        right[startIdx + j] += s;
      }
    } else if (cue.kind === 'riser') {
      const dur = 0.9;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const u = j / len;
        const t = j / sampleRate;
        const freq = (220 + u * u * 660) * pitch;
        const s = Math.sin(2 * Math.PI * freq * t) * u * (1 - Math.pow(u, 8)) * vol * 0.2;
        left[startIdx + j] += s;
        right[startIdx + j] += s;
      }
    } else if (cue.kind === 'tick') {
      const dur = 0.06;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const t = j / sampleRate;
        const s = Math.sin(2 * Math.PI * 1400 * pitch * t) * Math.exp(-t * 65) * vol * 0.22;
        left[startIdx + j] += s;
        right[startIdx + j] += s;
      }
    }
  }

  // Master limiter
  for (let i = 0; i < totalSamples; i++) {
    left[i] = softClip(left[i] * master);
    right[i] = softClip(right[i] * master);
  }

  return { left, right, sampleRate };
}

/** Encodes stereo Float32 PCM buffers into a standard 16-bit WAV Uint8Array. */
export function encodeWav(left: Float32Array, right: Float32Array, sampleRate: number): Uint8Array {
  const numChannels = 2;
  const numFrames = left.length;
  const byteRate = sampleRate * numChannels * 2;
  const blockAlign = numChannels * 2;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Uint8Array(buffer);
}
