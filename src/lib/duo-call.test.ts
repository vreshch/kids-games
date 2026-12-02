import { describe, expect, it } from 'vitest';

import { createCall } from './duo-call';
import { fakePeer, fakeTrack, settle, type FakePeer } from './duo-fakes';
import type { IceServer, RtcMessage } from './duo-voice';

const UDP = 'candidate:1 1 udp 2122260223 192.168.1.5 54321 typ host';
const TCP = 'candidate:2 1 tcp 1518280447 192.168.1.5 9 typ host tcptype active';

function setup(track: MediaStreamTrack | null = fakeTrack()) {
  const peers: FakePeer[] = [];
  const sent: RtcMessage[] = [];
  const heard: MediaStreamTrack[] = [];
  const servers: IceServer[][] = [];
  const call = createCall({
    createPeer: (list) => {
      servers.push(list);
      const peer = fakePeer();
      peers.push(peer);
      return peer;
    },
    send: (message) => sent.push(message),
    servers: () => [{ urls: 'stun:turn.example:3478' }],
    track: async () => track,
    onTrack: (t) => heard.push(t),
  });
  return { call, peers, sent, heard, servers };
}

const candidate = (line: string) => ({ candidate: line, toJSON: () => ({ candidate: line }) });

describe('duo call', () => {
  it('offers with the relay servers and the microphone on one two-way audio line', async () => {
    const { call, peers, sent, servers } = setup();
    await call.offer();
    expect(servers).toEqual([[{ urls: 'stun:turn.example:3478' }]]);
    expect(peers[0].getTransceivers()[0].direction).toBe('sendrecv');
    expect(peers[0].sent).toHaveLength(1);
    expect(sent).toEqual([{ t: 'rtc', n: 1, kind: 'offer', sdp: 'offer-sdp\r\n' }]);
  });

  it('starts a new call every time it offers, and closes the old one', async () => {
    const { call, peers, sent } = setup();
    for (let i = 0; i < 3; i += 1) void call.offer();
    await call.offer();
    expect(peers).toHaveLength(4);
    expect(peers.slice(0, 3).every((p) => p.closed)).toBe(true);
    expect(sent.map((m) => m.n)).toEqual([1, 2, 3, 4]);
  });

  it('sends UDP candidates only, tagged with the call', async () => {
    const { call, peers, sent } = setup();
    await call.offer();
    peers[0].onicecandidate?.({ candidate: candidate(TCP) });
    peers[0].onicecandidate?.({ candidate: candidate(UDP) });
    peers[0].onicecandidate?.({ candidate: null });
    expect(sent.slice(1)).toEqual([{ t: 'rtc', n: 1, kind: 'ice', candidate: { candidate: UDP } }]);
  });

  it('answers an offer, listens only without a microphone, and plays what comes', async () => {
    const { call, peers, sent, heard } = setup(null);
    await call.hear({ t: 'rtc', n: 7, kind: 'offer', sdp: 'offer-sdp' });
    expect(peers[0].remote).toEqual({ type: 'offer', sdp: 'offer-sdp' });
    expect(peers[0].sent).toEqual([null]);
    expect(sent).toEqual([{ t: 'rtc', n: 7, kind: 'answer', sdp: 'answer-sdp\r\n' }]);
    const track = fakeTrack('far');
    peers[0].ontrack?.({ track });
    expect(heard).toEqual([track]);
  });

  it('takes the answer and the candidates of its own call only', async () => {
    const { call, peers } = setup();
    await call.offer();
    await call.hear({ t: 'rtc', n: 1, kind: 'ice', candidate: { candidate: UDP } });
    await call.hear({ t: 'rtc', n: 9, kind: 'answer', sdp: 'stale' });
    expect(peers[0].remote).toBeNull();
    await call.hear({ t: 'rtc', n: 1, kind: 'answer', sdp: 'answer-sdp' });
    await call.hear({ t: 'rtc', n: 1, kind: 'answer', sdp: 'again' });
    await call.hear({ t: 'rtc', n: 1, kind: 'ice', candidate: { candidate: TCP } });
    await call.hear({ t: 'rtc', n: 1, kind: 'ice', candidate: { candidate: UDP } });
    await call.hear({ t: 'rtc', n: 0, kind: 'ice', candidate: { candidate: UDP } });
    expect(peers[0].remote).toEqual({ type: 'answer', sdp: 'answer-sdp' });
    expect(peers[0].added).toEqual([{ candidate: UDP }, { candidate: UDP }]);
  });

  it('swaps the microphone in the running call and stops on close', async () => {
    const { call, peers } = setup();
    await call.swap(fakeTrack());
    await call.offer();
    const next = fakeTrack('mic2');
    await call.swap(next);
    expect(peers[0].sent.at(-1)).toBe(next);
    call.close();
    expect(peers[0].closed).toBe(true);
    peers[0].onicecandidate?.({ candidate: candidate(UDP) });
    await settle();
  });
});
