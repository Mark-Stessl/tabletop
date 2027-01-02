import barnMusic from './Mondschein-Mais.mp3?inline';
import { useEffect, useRef, useState } from 'react';
import { play, useOff, useSoundMuted, useVolumes } from '../../audio/sound';
import { STAR_AT } from './comet';
import { CORN_SEATED, type Move } from './stage';
import bank from './foley.mp3?inline';

// Thirteen mono sample slots, each 750 ms, with a quiet guard at the end.
export async function loadBank(ctx: BaseAudioContext) {
  const res = await fetch(bank);
  return ctx.decodeAudioData(await res.arrayBuffer());
}

export function playMove(ctx: BaseAudioContext, output: AudioNode, buffer: AudioBuffer, move: Move, zero: number) {
  function cue(index: number, at: number, volume: number, rate = 1, pan = 0, trim = 0) {
    const when = zero + at,
      late = Math.max(0, ctx.currentTime - when);
    if (trim + late * rate >= 0.72) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      panner = ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    panner.pan.value = pan;
    source.connect(gain);
    gain.connect(panner);
    panner.connect(output);
    source.start(Math.max(when, ctx.currentTime), index * 0.75 + trim + late * rate, 0.726 - trim - late * rate);
    return { gain, panner, source };
  }

  const i = move.slot % 3;
  const rate = [0.96, 1.052, 1.013, 0.928, 1.08, 1][move.slot % 6];
  const second = move.slot % 2;
  // Skip the recorded approach. Only the latch impact belongs at full insertion.
  cue(second, CORN_SEATED, 0.68, rate, (i - 1) * 0.32, second ? 0.287 : 0.225);
  if (!move.launch) {
    if (move.gag === 4) {
      cue(2, CORN_SEATED + 0.014, 0.24, 1.17);
      cue(11, 0.576, 0.51, 1.01);
      cue(6, 0.759, 0.395, 1.27, 0.1);
      cue(6, 1.013, 0.18, 1.08, 0.53);
    } else {
      cue(2 + (move.gag % 3), 0.584, 0.31, rate);
      if (move.gag === 2 || move.gag === 5) cue(3, 0.809, 0.23, rate * 1.14);
    }
    return;
  }
  cue(2, 0.561, 0.36, 1.04);
  cue(3, 0.692, 0.39, 1.12);

  // Slots 10 and 11 stretch the original clucks without looping or doubling their pitch.
  const call = cue(10, 0.765, 1.08, 1.09);
  if (call) {
    const start = Math.max(ctx.currentTime, zero + 0.765);
    const distance = Math.min(1, (start - zero - 0.765) / 0.668);
    const end = zero + 1.433;
    call.gain.gain.setValueAtTime(1.08 * Math.exp(-2.2 * distance ** 2), start);
    call.panner.pan.setValueAtTime(0.73 * distance, start);
    if (start < end) {
      call.source.playbackRate.setValueAtTime(1.09 - 0.23 * distance, start).linearRampToValueAtTime(0.86, end);
      call.panner.pan.linearRampToValueAtTime(0.73, end);
      if (distance < 0.399) call.gain.gain.linearRampToValueAtTime(0.76, zero + 1.032);
      call.gain.gain.exponentialRampToValueAtTime(0.036, end);
    }
  }
  cue(3, 1.214, 0.174, 0.958, 0.49);
  cue(2, 1.365, 0.067, 0.902, 0.67);
  const fly = cue(5, 0.716, 0.32, 0.92);
  if (fly && zero + 0.716 >= ctx.currentTime) {
    fly.source.playbackRate.setValueAtTime(0.92, zero + 0.716).exponentialRampToValueAtTime(0.55, zero + 1.48);
    fly.panner.pan.setValueAtTime(0, zero + 0.77).linearRampToValueAtTime(0.71, zero + 1.46);
    fly.gain.gain.setValueAtTime(0.32, zero + 0.97).exponentialRampToValueAtTime(0.018, zero + 1.53);
  }
  cue(12, STAR_AT - 0.04, 0.42, 1, 0.53);
  cue(6, 1.379, 0.58);
  cue(6, 1.55, 0.14, 1.12);
  cue(7, 1.741, 0.39, 0.82);
  cue(8, 1.802, 0.32, 1.06);
  cue(7, 1.856, 0.42, 1.16);
  cue(8, 1.912, 0.24, 0.89);
  cue(9, 2.095, 0.26, 0.92);
  cue(9, 2.272, 0.22, 1.06);
  cue(9, 2.834, 0.24, 0.804);
  cue(9, 3.059, 0.13, 1.13);
  cue(5, 3.522, 0.205, 1.32);
  cue(1, 3.532, 0.26, 0.717);
}

/** her sounds and the barn's music, as loud as the site's sliders say */
export function useNestSound(move: Move | null, playing: boolean) {
  const vol = useVolumes(), off = useOff(), muted = useSoundMuted();
  const tune = muted || off.includes('music') ? 0 : vol.music, fx = muted || off.includes('sfx') ? 0 : vol.sfx;
  const [music, setMusic] = useState<AudioBuffer | null>(null);
  const musicGain = useRef<GainNode | null>(null);

  const context = useRef<AudioContext | null>(null);
  const [buffer, ready] = useState<AudioBuffer | null>(null);
  function unlock() {
    if (!window.AudioContext) return;
    if (!context.current) {
      const ctx = (context.current = new AudioContext());
      // Decode once per session, on the same user gesture as the effects.
      void fetch(barnMusic)
        .then((r) => r.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((track) => {
          if (context.current === ctx) setMusic(track);
        })
        .catch(() => {});
      loadBank(ctx)
        .then((b) => {
          if (context.current === ctx) ready(b);
        })
        .catch(() => {});
    }
    if (context.current.state === 'suspended') void context.current.resume();
  }
  useEffect(
    () => () => {
      void context.current?.close();
      context.current = null;
    },
    [],
  );
  useEffect(() => {
    const ctx = context.current;
    if (!ctx || !fx || !move || !buffer) return;
    const bus = ctx.createGain();
    bus.gain.value = fx;
    bus.connect(ctx.destination);
    playMove(ctx, bus, buffer, move, ctx.currentTime - (performance.now() - move.at) / 1000);
    return () => bus.disconnect();
  }, [move, fx, buffer]);

  useEffect(() => {
    const ctx = context.current;
    if (!ctx || !music || !playing) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    musicGain.current = gain;
    source.buffer = music;
    source.loop = true;
    source.loopEnd = Math.min(50, music.duration);
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start();
    return () => {
      musicGain.current = null;
      if (ctx.state === 'closed') return;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.065);
      source.stop(ctx.currentTime + 0.35);
    };
  }, [music, playing]);
  const launching = !!move?.launch;
  useEffect(() => {
    const ctx = context.current,
      gain = musicGain.current;
    if (!ctx || !gain) return;
    gain.gain.setTargetAtTime(
      tune * (launching ? 0.13 : 0.31),
      ctx.currentTime,
      launching ? 0.095 : 0.24,
    );
  }, [music, playing, tune, launching]);
  function nudge() {
    const ctx = context.current;
    if (!buffer || !fx || !ctx || ctx.state !== 'running') return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = 0.185 * fx;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(ctx.currentTime, 1.5, 0.45);
  }
  // you clicked your way in here: no need to wait for the next click
  useEffect(() => {
    if (navigator.userActivation?.hasBeenActive) unlock();
  }, []);
  useEffect(() => {
    if (move?.gold) play('coins', { strength: 0.5 });
  }, [move]);
  return { nudge, unlock };
}
