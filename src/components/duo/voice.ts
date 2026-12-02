import { createCall, type Peer } from '@/lib/duo-call';
import { createMic } from '@/lib/duo-mic';
import {
  devicesOf,
  type Device,
  type IceMessage,
  type IceServer,
  type RtcMessage,
} from '@/lib/duo-voice';

/** `blocked`: the player said no, or there is no microphone; the friend is still heard. */
export type MicState = 'asking' | 'live' | 'blocked';
export type VoiceState = {
  /** The toggle on the play-together screen. */
  wanted: boolean;
  /** In a room with voice on. */
  active: boolean;
  mic: MicState;
  micMuted: boolean;
  speakerMuted: boolean;
  inputs: Device[];
  outputs: Device[];
  input: string;
  output: string;
};

type Speaker = {
  srcObject: MediaProvider | null;
  muted: boolean;
  play: () => Promise<void>;
  setSinkId?: (id: string) => Promise<void>;
};

/** The browser APIs voice needs; tests pass fakes. */
export type VoiceDeps = {
  getUserMedia: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  listDevices: () => Promise<MediaDeviceInfo[]>;
  watchDevices: (onChange: () => void) => () => void;
  createPeer: (servers: IceServer[]) => Peer;
  createSpeaker: () => Speaker;
  streamOf: (track: MediaStreamTrack) => MediaStream;
  /** iOS: keeps the audio session able to record while the call is on. */
  holdTalk: (on: boolean) => void;
};

const IDLE: Omit<VoiceState, 'wanted'> = {
  active: false,
  mic: 'asking',
  micMuted: false,
  speakerMuted: false,
  inputs: [],
  outputs: [],
  input: '',
  output: '',
};
const quiet = () => undefined;

/** Voice chat for the two players of a room: one microphone, one call, one speaker. */
export function createVoice(deps: VoiceDeps) {
  let state: VoiceState = { wanted: true, ...IDLE };
  const listeners = new Set<() => void>();
  let servers: IceServer[] = [];
  let send: (message: RtcMessage) => void = quiet;
  let speaker: Speaker | null = null;
  let unwatch: () => void = quiet;
  let round = 0;
  const mic = createMic(deps.getUserMedia);
  const call = createCall({
    createPeer: deps.createPeer,
    send: (message) => send(message),
    servers: () => servers,
    track: mic.ready,
    onTrack: (track) => play(track),
  });

  const set = (patch: Partial<VoiceState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  function play(track: MediaStreamTrack) {
    if (!speaker) return;
    speaker.srcObject = deps.streamOf(track);
    speaker.play().catch(quiet);
  }

  async function refresh() {
    const list = await deps.listDevices().catch(() => []);
    const outputs = speaker?.setSinkId ? devicesOf(list, 'audiooutput', 'Speaker') : [];
    set({ inputs: devicesOf(list, 'audioinput', 'Microphone'), outputs });
  }

  function opened(track: MediaStreamTrack | null) {
    const mine = round;
    deps.holdTalk(Boolean(track));
    if (track) track.onended = () => mine === round && set({ mic: 'blocked' });
    set({ mic: track ? 'live' : 'blocked', input: track?.getSettings().deviceId ?? '' });
    void refresh();
  }

  /** Asks again inside a tap; iOS needs the talk session before the prompt. */
  function openMic() {
    const mine = round;
    deps.holdTalk(true);
    set({ mic: 'asking' });
    return mic.open().then((track) => {
      if (mine === round) opened(track);
      return mine === round ? track : null;
    });
  }

  /** The tap on a blocked microphone: ask once more and put it into the running call. */
  async function retryMic() {
    if (!state.active || state.mic !== 'blocked') return;
    speaker?.play().catch(quiet);
    const track = await openMic();
    if (track) await call.swap(track);
  }

  /** From the tap on Play together, so the mic prompt and the playback count as the player's. */
  function start(sender: (message: RtcMessage) => void) {
    stop();
    if (!state.wanted) return;
    send = sender;
    speaker = deps.createSpeaker();
    speaker.play().catch(quiet);
    set({ active: true });
    void openMic();
    unwatch = deps.watchDevices(() => void refresh());
  }

  function stop() {
    round += 1;
    call.close();
    mic.stop();
    unwatch();
    unwatch = quiet;
    if (speaker) speaker.srcObject = null;
    speaker = null;
    send = quiet;
    if (state.active) deps.holdTalk(false);
    if (state.active) set(IDLE);
  }

  /** Every time both are in: seat 0 starts a new call; a friend who left ends it. */
  function peers(seat: number, count: number) {
    if (!state.active) return;
    if (count < 2) call.close();
    else if (seat === 0) void call.offer();
  }

  function hear(message: IceMessage | RtcMessage) {
    if (message.t === 'ice') servers = message.servers;
    else if (state.active) void call.hear(message);
  }

  function muteMic(on: boolean) {
    mic.setMuted(on);
    set({ micMuted: on });
  }

  function muteSpeaker(on: boolean) {
    if (speaker) speaker.muted = on;
    set({ speakerMuted: on });
  }

  async function pickInput(id: string) {
    const track = await mic.switchTo(id);
    if (!track) return;
    await call.swap(track);
    set({ input: track.getSettings().deviceId ?? id });
  }

  async function pickOutput(id: string) {
    await speaker?.setSinkId?.(id).then(() => set({ output: id }), quiet);
  }

  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    want: (on: boolean) => set({ wanted: on }),
    start,
    stop,
    peers,
    hear,
    lost: () => call.close(),
    muteMic,
    retryMic,
    muteSpeaker,
    pickInput,
    pickOutput,
  };
}

export type VoiceEngine = ReturnType<typeof createVoice>;
