/** What the relay sends on join: the ICE servers for this room, maybe none. */
export type IceServer = { urls: string | string[]; username?: string; credential?: string };
export type IceMessage = { t: 'ice'; servers: IceServer[] };

export type Candidate = {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
};
/** Call setup between the two players; `n` names one call, so a closed call's leftovers drop. */
export type RtcMessage =
  | { t: 'rtc'; n: number; kind: 'offer'; sdp: string }
  | { t: 'rtc'; n: number; kind: 'answer'; sdp: string }
  | { t: 'rtc'; n: number; kind: 'ice'; candidate: Candidate };

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export function isIceMessage(value: unknown): value is IceMessage {
  return record(value) && value.t === 'ice' && Array.isArray(value.servers);
}

export function isRtcMessage(value: unknown): value is RtcMessage {
  if (!record(value) || value.t !== 'rtc' || typeof value.n !== 'number') return false;
  if (value.kind === 'offer' || value.kind === 'answer') return typeof value.sdp === 'string';
  return (
    value.kind === 'ice' && record(value.candidate) && typeof value.candidate.candidate === 'string'
  );
}

/** `candidate:<foundation> <component> <protocol> ...`; voice goes over UDP only. */
export function isUdpCandidate(line: string) {
  const fields = line.replace(/^a=/, '').split(' ');
  return fields.length > 2 && fields[2].toLowerCase() === 'udp';
}

/** The SDP without its TCP candidate lines. */
export const udpOnlySdp = (sdp: string) =>
  sdp
    .split('\r\n')
    .filter((line) => !line.startsWith('a=candidate:') || isUdpCandidate(line))
    .join('\r\n');

export type Device = { id: string; label: string };
type DeviceInfo = Pick<MediaDeviceInfo, 'deviceId' | 'kind' | 'label'>;

/** The microphones or speakers to pick from, with a name even before labels are allowed. */
export function devicesOf(list: DeviceInfo[], kind: MediaDeviceKind, name: string): Device[] {
  return list
    .filter((d) => d.kind === kind && d.deviceId)
    .map((d, i) => ({ id: d.deviceId, label: d.label || `${name} ${i + 1}` }));
}
