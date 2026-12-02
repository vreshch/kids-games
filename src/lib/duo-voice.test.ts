import { describe, expect, it } from 'vitest';

import { devicesOf, isIceMessage, isRtcMessage, isUdpCandidate, udpOnlySdp } from './duo-voice';

const UDP = 'candidate:1 1 udp 2122260223 192.168.1.5 54321 typ host';
const TCP = 'candidate:2 1 tcp 1518280447 192.168.1.5 9 typ host tcptype active';

describe('duo voice messages', () => {
  it('knows UDP candidates from TCP ones', () => {
    expect(isUdpCandidate(UDP)).toBe(true);
    expect(isUdpCandidate(`a=${UDP.replace('udp', 'UDP')}`)).toBe(true);
    expect(isUdpCandidate(TCP)).toBe(false);
    expect(isUdpCandidate('')).toBe(false);
  });

  it('drops TCP candidate lines from an SDP and keeps the rest', () => {
    const sdp = ['v=0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111', `a=${UDP}`, `a=${TCP}`, ''].join('\r\n');
    expect(udpOnlySdp(sdp)).toBe(
      ['v=0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111', `a=${UDP}`, ''].join('\r\n')
    );
  });

  it('accepts only well-formed ice and rtc messages', () => {
    expect(isIceMessage({ t: 'ice', servers: [] })).toBe(true);
    expect(isIceMessage({ t: 'ice' })).toBe(false);
    expect(isRtcMessage({ t: 'rtc', n: 1, kind: 'offer', sdp: 'v=0' })).toBe(true);
    expect(isRtcMessage({ t: 'rtc', n: 1, kind: 'answer', sdp: 3 })).toBe(false);
    expect(isRtcMessage({ t: 'rtc', n: 1, kind: 'ice', candidate: { candidate: UDP } })).toBe(true);
    expect(isRtcMessage({ t: 'rtc', n: 1, kind: 'ice', candidate: null })).toBe(false);
    expect(isRtcMessage({ t: 'rtc', kind: 'offer', sdp: '' })).toBe(false);
    expect(isRtcMessage({ t: 'snap' })).toBe(false);
    expect(isRtcMessage(null)).toBe(false);
  });

  it('lists devices of one kind, with a name when the label is hidden', () => {
    const list = [
      { deviceId: 'a', kind: 'audioinput', label: 'Headset' },
      { deviceId: 'b', kind: 'audioinput', label: '' },
      { deviceId: 'c', kind: 'audiooutput', label: 'Speaker' },
      { deviceId: '', kind: 'audioinput', label: '' },
    ] as const;
    expect(devicesOf([...list], 'audioinput', 'Microphone')).toEqual([
      { id: 'a', label: 'Headset' },
      { id: 'b', label: 'Microphone 2' },
    ]);
    expect(devicesOf([...list], 'audiooutput', 'Speaker')).toEqual([{ id: 'c', label: 'Speaker' }]);
  });
});
