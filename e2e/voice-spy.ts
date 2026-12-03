import { expect, type Page } from '@playwright/test';

type Spy = { pcs: RTCPeerConnection[]; mics: number; audios: HTMLMediaElement[] };
type SpyWindow = Window & { __voice: Spy };

/**
 * Runs in the page before its scripts: records peer connections, microphone asks and
 * played elements, so nothing test-only ships to players. `deny` plays a player saying no;
 * `relayOnly` forces the call through TURN.
 */
function install({ deny, relayOnly }: { deny: boolean; relayOnly: boolean }) {
  const spy: Spy = { pcs: [], mics: 0, audios: [] };
  (window as unknown as SpyWindow).__voice = spy;
  const Native = window.RTCPeerConnection;
  window.RTCPeerConnection = class extends Native {
    constructor(config?: RTCConfiguration) {
      super(relayOnly ? { ...config, iceTransportPolicy: 'relay' } : config);
      spy.pcs.push(this);
    }
  } as typeof RTCPeerConnection;
  const devices = navigator.mediaDevices;
  const ask = devices.getUserMedia.bind(devices);
  devices.getUserMedia = async (constraints) => {
    spy.mics += 1;
    const stream = await ask(constraints);
    if (!deny) return stream;
    // the real grant first: without it Chrome hides host IPs behind mDNS names
    stream.getTracks().forEach((t) => t.stop());
    throw new DOMException('Permission denied', 'NotAllowedError');
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    spy.audios.push(this);
    return play.call(this);
  };
}

export const spyOnVoice = (page: Page, deny = false, relayOnly = false) =>
  page.addInitScript(install, { deny, relayOnly });

/** The call as `getStats` sees it, from the newest open peer connection. */
export const callOf = (page: Page) =>
  page.evaluate(async () => {
    const spy = (window as unknown as SpyWindow).__voice;
    const pc = spy.pcs.filter((p) => p.connectionState !== 'closed').at(-1);
    if (!pc) return null;
    const stats = await pc.getStats();
    let pair: RTCIceCandidatePairStats | undefined;
    let bytes = 0;
    stats.forEach((s) => {
      if (s.type === 'transport' && s.selectedCandidatePairId) {
        pair = stats.get(s.selectedCandidatePairId);
      }
      if (s.type === 'inbound-rtp' && s.kind === 'audio') bytes = s.bytesReceived;
    });
    const local = pair && stats.get(pair.localCandidateId);
    const remote = pair && stats.get(pair.remoteCandidateId);
    return {
      state: pair?.state,
      local: local?.protocol,
      remote: remote?.protocol,
      localType: local?.candidateType,
      remoteType: remote?.candidateType,
      relayProtocol: local?.relayProtocol,
      bytes,
      micOn: pc.getSenders()[0]?.track?.enabled ?? null,
    };
  });

/** How many times the page asked for the mic, its peer connections, and the friend's speaker. */
export const spyOf = (page: Page) =>
  page.evaluate(() => {
    const spy = (window as unknown as SpyWindow).__voice;
    const speaker = spy.audios.find((a) => a.srcObject);
    return {
      mics: spy.mics,
      pcs: spy.pcs.length,
      open: spy.pcs.filter((p) => p.connectionState !== 'closed').length,
      speakerMuted: speaker ? speaker.muted : null,
    };
  });

/** Connected over UDP, and the friend's audio keeps coming in. */
export async function expectTalking(page: Page) {
  await expect
    .poll(() => callOf(page), { timeout: 15_000 })
    .toMatchObject({ state: 'succeeded', local: 'udp', remote: 'udp' });
  const before = (await callOf(page))!.bytes;
  await expect.poll(async () => (await callOf(page))!.bytes).toBeGreaterThan(before);
  return callOf(page);
}
