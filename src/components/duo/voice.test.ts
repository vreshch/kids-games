import { describe, expect, it } from 'vitest';

import { fakePeer, fakeStream, fakeTrack, settle, type FakePeer } from '@/lib/duo-fakes';
import type { RtcMessage } from '@/lib/duo-voice';

import { createVoice } from './voice';

function setup({ deny = false } = {}) {
  const mic = { deny };
  const peers: FakePeer[] = [];
  const sent: RtcMessage[] = [];
  const sessions: boolean[] = [];
  const mics: MediaStreamTrack[] = [];
  const speaker = { srcObject: null as unknown, muted: false, plays: 0, sink: '' };
  const voice = createVoice({
    getUserMedia: async () => {
      if (mic.deny) throw new Error('NotAllowedError');
      const track = fakeTrack('mic1');
      mics.push(track);
      return fakeStream(track);
    },
    listDevices: async () =>
      [
        { deviceId: 'mic1', kind: 'audioinput', label: 'One' },
        { deviceId: 'mic2', kind: 'audioinput', label: 'Two' },
        { deviceId: 'out1', kind: 'audiooutput', label: 'Out' },
      ] as MediaDeviceInfo[],
    watchDevices: () => () => undefined,
    createPeer: () => {
      peers.push(fakePeer());
      return peers.at(-1)!;
    },
    createSpeaker: () =>
      Object.assign(speaker, {
        play: async () => void (speaker.plays += 1),
        setSinkId: async (id: string) => void (speaker.sink = id),
      }) as never,
    streamOf: (track) => ({ track }) as unknown as MediaStream,
    holdTalk: (on) => sessions.push(on),
  });
  const start = async () => {
    voice.start((m) => sent.push(m));
    voice.hear({ t: 'ice', servers: [] });
    await settle();
  };
  return { voice, peers, sent, sessions, mics, speaker, start, mic };
}

describe('duo voice', () => {
  it('asks for nothing when the player turned voice off', async () => {
    const { voice, peers, mics, speaker, start } = setup();
    voice.want(false);
    await start();
    voice.peers(0, 2);
    voice.hear({ t: 'rtc', n: 1, kind: 'offer', sdp: 'x' });
    await settle();
    expect(voice.get().active).toBe(false);
    expect(mics).toHaveLength(0);
    expect(peers).toHaveLength(0);
    expect(speaker.plays).toBe(0);
  });

  it('opens the mic and the speaker in the tap and lists the devices', async () => {
    const { voice, sessions, speaker, start } = setup();
    await start();
    expect(speaker.plays).toBe(1);
    expect(sessions).toEqual([true, true]);
    expect(voice.get()).toMatchObject({ active: true, mic: 'live', input: 'mic1' });
    expect(voice.get().inputs.map((d) => d.id)).toEqual(['mic1', 'mic2']);
    expect(voice.get().outputs.map((d) => d.id)).toEqual(['out1']);
  });

  it('seat 0 starts a new call each time both are in, and ends it when the friend leaves', async () => {
    const { voice, peers, sent, start } = setup();
    await start();
    for (const count of [2, 1, 2, 2]) voice.peers(0, count);
    await settle();
    expect(sent.filter((m) => m.kind === 'offer').map((m) => m.n)).toEqual([1, 2, 3]);
    expect(peers.map((p) => p.closed)).toEqual([true, true, false]);
    voice.lost();
    expect(peers[2].closed).toBe(true);
  });

  it('seat 1 waits for the offer and plays the friend', async () => {
    const { voice, peers, sent, speaker, start } = setup();
    await start();
    voice.peers(1, 2);
    expect(peers).toHaveLength(0);
    voice.hear({ t: 'rtc', n: 4, kind: 'offer', sdp: 'offer' });
    await settle();
    expect(sent).toEqual([{ t: 'rtc', n: 4, kind: 'answer', sdp: 'answer-sdp\r\n' }]);
    const track = fakeTrack('far');
    peers[0].ontrack?.({ track });
    expect(speaker.srcObject).toEqual({ track });
  });

  it('mutes the mic and the friend, switches devices, and stops everything', async () => {
    const { voice, mics, peers, speaker, start } = setup();
    await start();
    voice.peers(0, 2);
    await settle();
    voice.muteMic(true);
    voice.muteSpeaker(true);
    expect(mics[0].enabled).toBe(false);
    expect(speaker.muted).toBe(true);
    expect(voice.get()).toMatchObject({ micMuted: true, speakerMuted: true });
    await voice.pickInput('mic2');
    expect(peers[0].sent.at(-1)).toBe(mics[1]);
    await voice.pickOutput('out1');
    expect(voice.get().output).toBe('out1');
    voice.stop();
    expect(mics.every((m) => (m as unknown as { stopped: boolean }).stopped)).toBe(true);
    expect(peers[0].closed).toBe(true);
    expect(voice.get()).toMatchObject({ active: false, micMuted: false, wanted: true });
  });

  it('goes on listening when the microphone is blocked', async () => {
    const { voice, sessions, sent, start } = setup({ deny: true });
    await start();
    expect(voice.get().mic).toBe('blocked');
    expect(sessions).toEqual([true, false]);
    voice.peers(0, 2);
    await settle();
    expect(sent.map((m) => m.kind)).toEqual(['offer']);
  });

  it('a tap on the blocked microphone asks again and talks in the same call', async () => {
    const { voice, peers, mics, sessions, start, mic } = setup({ deny: true });
    await start();
    voice.peers(0, 2);
    await settle();
    await voice.retryMic();
    expect(voice.get().mic).toBe('blocked');
    mic.deny = false;
    await voice.retryMic();
    expect(voice.get().mic).toBe('live');
    expect(sessions.at(-1)).toBe(true);
    expect(peers).toHaveLength(1);
    expect(peers[0].sent.at(-1)).toBe(mics[0]);
  });

  it('a microphone that ends (a phone call) can be turned on again', async () => {
    const { voice, mics, start } = setup();
    await start();
    (mics[0].onended as () => void)();
    expect(voice.get().mic).toBe('blocked');
    await voice.retryMic();
    expect(voice.get().mic).toBe('live');
    expect(mics).toHaveLength(2);
  });

  it('tells listeners about changes until they unsubscribe', () => {
    const { voice } = setup();
    let calls = 0;
    const off = voice.subscribe(() => (calls += 1));
    voice.want(false);
    off();
    voice.want(true);
    expect(calls).toBe(1);
  });
});
