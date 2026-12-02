/** Phone calls sound like this: no echo, less noise, an even level. */
export const VOICE: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

type GetUserMedia = (constraints: MediaStreamConstraints) => Promise<MediaStream>;

/** Calls `getUserMedia` now (inside the tap) and turns a throw into a rejection. */
function ask(getUserMedia: GetUserMedia, deviceId?: string) {
  const audio = deviceId ? { ...VOICE, deviceId: { exact: deviceId } } : VOICE;
  try {
    return getUserMedia({ audio });
  } catch (error) {
    return Promise.reject(error);
  }
}

/** This player's microphone: asked once per room, switchable, muted through `enabled`. */
export function createMic(getUserMedia: GetUserMedia) {
  let track: MediaStreamTrack | null = null;
  let ready: Promise<MediaStreamTrack | null> = Promise.resolve(null);
  let muted = false;
  let round = 0;

  /** Keeps the new track unless the mic was stopped while the browser was asking. */
  const take = (mine: number) => (stream: MediaStream) => {
    if (mine !== round) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }
    track?.stop();
    track = stream.getAudioTracks()[0] ?? null;
    if (track) track.enabled = !muted;
    return track;
  };

  /** Null when the player said no or there is no microphone. */
  function open() {
    ready = ask(getUserMedia).then(take(round), () => null);
    return ready;
  }

  /** Another microphone; on a failure the old one stays. */
  function switchTo(deviceId: string) {
    const kept = track;
    ready = ask(getUserMedia, deviceId).then(take(round), () => kept);
    return ready;
  }

  function setMuted(on: boolean) {
    muted = on;
    if (track) track.enabled = !on;
  }

  function stop() {
    round += 1;
    track?.stop();
    track = null;
    muted = false;
    ready = Promise.resolve(null);
  }

  return { open, switchTo, setMuted, stop, ready: () => ready };
}
