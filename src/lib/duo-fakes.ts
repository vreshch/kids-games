import type { Peer } from './duo-call';
import type { Candidate } from './duo-voice';

/** Test doubles for the WebRTC parts of voice chat; no browser needed. */
export function fakeTrack(deviceId = 'mic1') {
  const track = {
    enabled: true,
    stopped: false,
    stop: () => void (track.stopped = true),
    getSettings: () => ({ deviceId }),
  };
  return track as unknown as MediaStreamTrack & { stopped: boolean };
}

export const fakeStream = (track: MediaStreamTrack) =>
  ({ getAudioTracks: () => [track], getTracks: () => [track] }) as unknown as MediaStream;

export type FakePeer = Peer & {
  closed: boolean;
  added: Candidate[];
  sent: (MediaStreamTrack | null)[];
  remote: RTCSessionDescriptionInit | null;
};

export function fakePeer(): FakePeer {
  const lines: ReturnType<Peer['getTransceivers']> = [];
  const peer: FakePeer = {
    closed: false,
    added: [],
    sent: [],
    remote: null,
    localDescription: null,
    remoteDescription: null,
    signalingState: 'stable',
    onicecandidate: null,
    ontrack: null,
    addTransceiver: () => lines.push(line()),
    getTransceivers: () => lines,
    createOffer: async () => ({ type: 'offer', sdp: 'offer-sdp\r\n' }),
    createAnswer: async () => ({ type: 'answer', sdp: 'answer-sdp\r\n' }),
    setLocalDescription: async (d) => {
      Object.assign(peer, { localDescription: { sdp: d.sdp ?? '' } });
      if (d.type === 'offer') Object.assign(peer, { signalingState: 'have-local-offer' });
    },
    setRemoteDescription: async (d) => {
      if (d.type === 'offer') lines.push(line());
      Object.assign(peer, { remote: d, remoteDescription: d, signalingState: 'stable' });
    },
    addIceCandidate: async (c) => void peer.added.push(c),
    close: () => void (peer.closed = true),
  };
  const line = () => ({
    direction: 'recvonly' as RTCRtpTransceiverDirection,
    sender: { replaceTrack: async (t: MediaStreamTrack | null) => void peer.sent.push(t) },
  });
  return peer;
}

/** Lets every queued promise step finish. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
