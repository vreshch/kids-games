'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { declareAudioSession } from '@/lib/audio-session';
import type { Peer } from '@/lib/duo-call';

import { createVoice, type VoiceDeps } from './voice';

/** async: a missing `navigator.mediaDevices` (no HTTPS) becomes a rejection, not a throw. */
const browser: VoiceDeps = {
  getUserMedia: async (constraints) => navigator.mediaDevices.getUserMedia(constraints),
  listDevices: async () => navigator.mediaDevices.enumerateDevices(),
  watchDevices: (onChange) => {
    const devices = navigator.mediaDevices;
    devices?.addEventListener('devicechange', onChange);
    return () => devices?.removeEventListener('devicechange', onChange);
  },
  createPeer: (iceServers) => new RTCPeerConnection({ iceServers }) as unknown as Peer,
  createSpeaker: () => {
    const audio = new Audio();
    audio.autoplay = true;
    return audio;
  },
  streamOf: (track) => new MediaStream([track]),
  audioSession: declareAudioSession,
};

/** The voice chat of one game screen; it stops when the screen goes away. */
export function useVoice() {
  const [engine] = useState(() => createVoice(browser));
  const state = useSyncExternalStore(engine.subscribe, engine.get, engine.get);
  useEffect(() => () => engine.stop(), [engine]);
  return useMemo(() => ({ ...engine, state }), [engine, state]);
}

export type Voice = ReturnType<typeof useVoice>;
