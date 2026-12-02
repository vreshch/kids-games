import {
  isUdpCandidate,
  udpOnlySdp,
  type Candidate,
  type IceServer,
  type RtcMessage,
} from './duo-voice';

type Sender = { replaceTrack: (track: MediaStreamTrack | null) => Promise<void> };
type Transceiver = { direction: RTCRtpTransceiverDirection; sender: Sender };
type IceEvent = { candidate: { candidate: string; toJSON: () => Candidate } | null };

/** The part of `RTCPeerConnection` a call uses; tests pass a fake. */
export type Peer = {
  addTransceiver: (kind: 'audio', init: { direction: RTCRtpTransceiverDirection }) => unknown;
  getTransceivers: () => Transceiver[];
  createOffer: () => Promise<RTCSessionDescriptionInit>;
  createAnswer: () => Promise<RTCSessionDescriptionInit>;
  setLocalDescription: (description: RTCSessionDescriptionInit) => Promise<void>;
  setRemoteDescription: (description: RTCSessionDescriptionInit) => Promise<void>;
  addIceCandidate: (candidate: Candidate) => Promise<void>;
  close: () => void;
  readonly localDescription: { sdp: string } | null;
  readonly remoteDescription: unknown;
  readonly signalingState: string;
  onicecandidate: ((event: IceEvent) => void) | null;
  ontrack: ((event: { track: MediaStreamTrack }) => void) | null;
};

export type CallDeps = {
  createPeer: (servers: IceServer[]) => Peer;
  send: (message: RtcMessage) => void;
  servers: () => IceServer[];
  /** This player's microphone track, or null to only listen. */
  track: () => Promise<MediaStreamTrack | null>;
  onTrack: (track: MediaStreamTrack) => void;
};

/** One audio call at a time: seat 0 offers, seat 1 answers; steps run one after another. */
export function createCall(deps: CallDeps) {
  let peer: Peer | null = null;
  let id = 0;
  let early: Candidate[] = [];
  let queue = Promise.resolve();
  const run = (step: () => Promise<void>) => (queue = queue.then(step).catch(() => undefined));

  function close() {
    peer?.close();
    peer = null;
    early = [];
  }

  function open(n: number) {
    close();
    id = n;
    const next = deps.createPeer(deps.servers());
    next.onicecandidate = ({ candidate }) => {
      if (peer !== next || !candidate || !isUdpCandidate(candidate.candidate)) return;
      deps.send({ t: 'rtc', n, kind: 'ice', candidate: candidate.toJSON() });
    };
    next.ontrack = ({ track }) => peer === next && deps.onTrack(track);
    peer = next;
    return next;
  }

  /** One audio line both ways; with no microphone it only listens. */
  async function attach(next: Peer) {
    const [line] = next.getTransceivers();
    line.direction = 'sendrecv';
    await line.sender.replaceTrack(await deps.track());
  }

  async function describe(next: Peer, kind: 'offer' | 'answer', n: number) {
    await next.setLocalDescription(
      kind === 'offer' ? await next.createOffer() : await next.createAnswer()
    );
    if (peer !== next) return;
    deps.send({ t: 'rtc', n, kind, sdp: udpOnlySdp(next.localDescription?.sdp ?? '') });
  }

  async function flush(next: Peer) {
    for (const candidate of early.splice(0)) {
      await next.addIceCandidate(candidate).catch(() => undefined);
    }
  }

  /** Seat 0, each time the friend is (back) in the room: a new call. */
  const offer = () =>
    run(async () => {
      const next = open(id + 1);
      next.addTransceiver('audio', { direction: 'sendrecv' });
      await attach(next);
      await describe(next, 'offer', id);
    });

  async function answer(n: number, sdp: string) {
    const next = open(n);
    await next.setRemoteDescription({ type: 'offer', sdp });
    await attach(next);
    await flush(next);
    await describe(next, 'answer', n);
  }

  async function settle(message: RtcMessage) {
    if (message.kind === 'offer') return answer(message.n, message.sdp);
    if (!peer || message.n !== id) return;
    if (message.kind === 'answer') {
      if (peer.signalingState !== 'have-local-offer') return;
      await peer.setRemoteDescription({ type: 'answer', sdp: message.sdp });
      return flush(peer);
    }
    if (!isUdpCandidate(message.candidate.candidate)) return;
    if (peer.remoteDescription) await peer.addIceCandidate(message.candidate);
    else early.push(message.candidate);
  }

  const hear = (message: RtcMessage) => run(() => settle(message));

  /** A new microphone in the same call, no new offer needed. */
  const swap = (track: MediaStreamTrack) =>
    peer
      ?.getTransceivers()[0]
      ?.sender.replaceTrack(track)
      .catch(() => undefined);

  return { offer, hear, swap, close };
}
