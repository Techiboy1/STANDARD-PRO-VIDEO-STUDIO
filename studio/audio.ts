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
  sampleRate = 44100, range?:{startSample:number;endSample:number}
): { left: Float32Array; right: Float32Array; sampleRate: number } {
  const fullSamples = Math.max(1, Math.ceil(durationSeconds * sampleRate));
  const offset=range?.startSample??0,end=range?.endSample??fullSamples;
  if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(end)||offset<0||end<=offset||end>fullSamples)throw Error('Invalid audio sample range.');
  const totalSamples=end-offset;
  if(totalSamples>sampleRate*600)throw Error('Use bounded audio chunks for long projects.');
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
      const t = (offset+i) / sampleRate;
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
    const startIdx = Math.floor(cue.at * sampleRate)-offset;
    if (startIdx >= totalSamples || startIdx < -Math.ceil(1.2*sampleRate)) continue;
    const vol = Math.max(0, Math.min(1, cue.volume ?? 0.55)) * (audioConfig.sfxVolume ?? 1);
    const pitch = cue.pitch ?? 1;

    if (['cow-moo','horse-neigh','duck-quack','thunder','waves','fire','water-drop','keyboard','phone-ring','engine','glass-clink','knock'].includes(cue.kind)) {
      const kind=cue.kind,dur=kind==='water-drop'?.42:kind==='glass-clink'?.55:kind==='keyboard'||kind==='knock'?.5:1.2;
      const len=Math.min(totalSamples-startIdx,Math.ceil(dur*sampleRate));let seed=9337,slow=0,mid=0,phase=0;
      for(let j=0;j<len;j++){const t=j/sampleRate,u=t/dur;seed=(seed*1664525+1013904223)>>>0;const noise=seed/4294967296*2-1;slow+=.014*(noise-slow);mid+=.16*(noise-mid);const smooth=Math.sin(Math.PI*Math.min(1,u));let sample=0;
        const f=kind==='cow-moo'?83+29*Math.sin(Math.PI*u):kind==='horse-neigh'?260+210*Math.sin(Math.PI*u)+60*Math.sin(t*25):kind==='duck-quack'?220+85*Math.sin(t*20):kind==='water-drop'?850-520*u:kind==='engine'?48+22*Math.sin(Math.PI*u):170;
        phase+=2*Math.PI*pitch*f/sampleRate;
        const harmonics=Math.sin(phase)+.43*Math.sin(phase*2)+.18*Math.sin(phase*3);
        if(kind==='cow-moo')sample=(harmonics*.52+mid*.25)*smooth;
        else if(kind==='horse-neigh')sample=(harmonics*.45+mid*.35)*smooth*(.7+.3*Math.sin(t*24));
        else if(kind==='duck-quack')sample=(harmonics*.35+mid*.45)*Math.max(0,Math.sin(t*12))*smooth;
        else if(kind==='thunder')sample=(slow*3+mid*.18)*Math.exp(-t*2.2)*Math.min(1,t*30);
        else if(kind==='waves')sample=(mid*.65+slow*.85)*smooth;
        else if(kind==='fire')sample=(mid*.6+(Math.abs(noise)>.96?noise*.8:0))*smooth;
        else if(kind==='water-drop')sample=Math.sin(phase)*Math.exp(-t*12)*Math.min(1,t*200);
        else if(kind==='keyboard')sample=(noise*.6+Math.sin(phase)*.2)*Math.exp(-(t%.13)*80);
        else if(kind==='phone-ring')sample=(Math.sin(2*Math.PI*440*t*pitch)+Math.sin(2*Math.PI*490*t*pitch))*.4*(t<.35||t>.55&&t<.9?1:0);
        else if(kind==='engine')sample=(harmonics*.4+slow*.9)*(.5+.5*smooth);
        else if(kind==='glass-clink')sample=(Math.sin(2*Math.PI*1300*t*pitch)+.5*Math.sin(2*Math.PI*2100*t*pitch))*.5*Math.exp(-t*9);
        else sample=(harmonics*.48+mid*.3)*Math.exp(-(t%.24)*30);
        const v=sample*vol*.5;if(startIdx+j>=0){left[startIdx+j]+=v;right[startIdx+j]+=v;}
      }
    } else if (cue.kind==='footstep'||cue.kind==='door'||cue.kind==='spring'||cue.kind==='rain'||cue.kind==='wind'||cue.kind==='click') {
      const kind=cue.kind,dur=kind==='click'?.08:kind==='footstep'?.22:kind==='door'?.48:kind==='spring'?.58:1.2;
      const len=Math.min(totalSamples-startIdx,Math.ceil(dur*sampleRate));let seed=731,noise=0,phase=0;
      for(let j=0;j<len;j++){const t=j/sampleRate,u=t/dur;seed=(seed*1664525+1013904223)>>>0;const white=seed/4294967296*2-1;noise+=(kind==='rain'?.28:.12)*(white-noise);
       const env=kind==='rain'||kind==='wind'?Math.sin(Math.PI*Math.min(1,u)):Math.exp(-t*(kind==='click'?45:kind==='footstep'?15:5))*Math.min(1,t*180);
       phase+=2*Math.PI*pitch*(kind==='spring'?260+240*Math.sin(t*22):kind==='door'?65:kind==='footstep'?92:kind==='click'?950:120)/sampleRate;
       const value=(kind==='rain'?white*.6+noise*.4:kind==='wind'?noise:kind==='spring'?Math.sin(phase)*.9+noise*.1:kind==='click'?white*.7+Math.sin(phase)*.3:Math.sin(phase)*.45+noise*.55)*env*vol*.45;
       if(startIdx+j>=0){left[startIdx+j]+=value;right[startIdx+j]+=value;}
      }
    } else if (cue.kind === 'cat-meow' || cue.kind === 'dog-bark' || cue.kind === 'bird-chirp' || cue.kind === 'lion-roar') {
      // Original stylized cartoon animal sounds, not recordings of real animals.
      const kind=cue.kind,dur=kind==='cat-meow'?0.75:kind==='dog-bark'?0.42:kind==='bird-chirp'?0.6:1.2;
      const len=Math.min(totalSamples-startIdx,Math.ceil(dur*sampleRate));
      let phase=0,seed=1337,noise=0;
      for(let j=0;j<len;j++){
        const t=j/sampleRate,u=t/dur,env=Math.sin(Math.PI*u)*Math.exp(-u*(kind==='dog-bark'?3:1));
        seed=(seed*1664525+1013904223)>>>0;noise=.72*noise+.28*(seed/4294967296*2-1);
        const f=kind==='cat-meow'?420+270*Math.sin(Math.PI*u):kind==='dog-bark'?155+90*Math.exp(-t*20):kind==='bird-chirp'?1550+900*Math.sin(2*Math.PI*u*3):55+42*Math.sin(Math.PI*u);
        phase+=2*Math.PI*f*pitch/sampleRate;
        const toned=Math.sin(phase)+.35*Math.sin(phase*2)+.15*Math.sin(phase*3);
        const rough=kind==='lion-roar'?.75:kind==='dog-bark'?.45:.05;
        const sample=(toned*(1-rough)+noise*rough)*env*vol*.38;
        if(startIdx+j<0)continue;left[startIdx+j]+=sample;right[startIdx+j]+=sample;
      }
    } else if (cue.kind === 'chime') {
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
        if(startIdx+j<0)continue; left[startIdx + j] += s;
        right[startIdx + j] += s * 0.95;
      }
    } else if (cue.kind === 'whoosh') {
      const dur = 0.42;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      let seed = 1337;
      let prev = 0;
      for (let j = 0; j < len; j++) {
        const u = j / Math.min(fullSamples-(startIdx+offset),Math.ceil(dur*sampleRate));
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = (seed / 4294967296) * 2 - 1;
        const cutoff = 0.04 + Math.sin(u * Math.PI) * 0.35;
        prev = prev + cutoff * (white - prev);
        const env = Math.sin(u * Math.PI);
        const s = prev * env * vol * 0.38;
        if(startIdx+j<0)continue; left[startIdx + j] += s * (1 - u * 0.4);
        right[startIdx + j] += s * (0.6 + u * 0.4);
      }
    } else if (cue.kind === 'pop') {
      const dur = 0.14;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const t = j / sampleRate;
        const freq = (190 + 260 * Math.exp(-t * 32)) * pitch;
        const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 28) * vol * 0.35;
        if(startIdx+j<0)continue; left[startIdx + j] += s;
        right[startIdx + j] += s;
      }
    } else if (cue.kind === 'impact') {
      const dur = 0.55;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const t = j / sampleRate;
        const freq = (48 + 110 * Math.exp(-t * 16)) * pitch;
        const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 6.8) * vol * 0.45;
        if(startIdx+j<0)continue; left[startIdx + j] += s;
        right[startIdx + j] += s;
      }
    } else if (cue.kind === 'riser') {
      const dur = 0.9;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const u = j / Math.min(fullSamples-(startIdx+offset),Math.ceil(dur*sampleRate));
        const t = j / sampleRate;
        const freq = (220 + u * u * 660) * pitch;
        const s = Math.sin(2 * Math.PI * freq * t) * u * (1 - Math.pow(u, 8)) * vol * 0.2;
        if(startIdx+j<0)continue; left[startIdx + j] += s;
        right[startIdx + j] += s;
      }
    } else if (cue.kind === 'tick') {
      const dur = 0.06;
      const len = Math.min(totalSamples - startIdx, Math.ceil(dur * sampleRate));
      for (let j = 0; j < len; j++) {
        const t = j / sampleRate;
        const s = Math.sin(2 * Math.PI * 1400 * pitch * t) * Math.exp(-t * 65) * vol * 0.22;
        if(startIdx+j<0)continue; left[startIdx + j] += s;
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
