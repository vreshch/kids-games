import { describe, expect, it } from 'vitest';

import { fakeStream, fakeTrack } from './duo-fakes';
import { createMic, VOICE } from './duo-mic';

describe('duo mic', () => {
  it('asks for a voice microphone right away and keeps the mute on a new one', async () => {
    const asked: MediaStreamConstraints[] = [];
    const first = fakeTrack('a');
    const second = fakeTrack('b');
    const tracks = [first, second];
    const mic = createMic(async (c) => {
      asked.push(c);
      return fakeStream(tracks.shift()!);
    });
    const opening = mic.open();
    expect(asked).toEqual([{ audio: VOICE }]);
    expect(await opening).toBe(first);
    mic.setMuted(true);
    expect(first.enabled).toBe(false);
    expect(await mic.switchTo('b')).toBe(second);
    expect(asked[1]).toEqual({ audio: { ...VOICE, deviceId: { exact: 'b' } } });
    expect(first.stopped).toBe(true);
    expect(second.enabled).toBe(false);
    expect(await mic.ready()).toBe(second);
    mic.stop();
    expect(second.stopped).toBe(true);
    expect(await mic.ready()).toBeNull();
  });

  it('gives null when the player says no or there is no microphone API', async () => {
    const denied = createMic(() => Promise.reject(new Error('NotAllowedError')));
    expect(await denied.open()).toBeNull();
    const missing = createMic(() => {
      throw new TypeError('no mediaDevices');
    });
    expect(await missing.open()).toBeNull();
  });

  it('keeps the old microphone when a switch fails', async () => {
    const first = fakeTrack('a');
    let fail = false;
    const mic = createMic(async () => {
      if (fail) throw new Error('gone');
      return fakeStream(first);
    });
    await mic.open();
    fail = true;
    expect(await mic.switchTo('b')).toBe(first);
    expect(first.stopped).toBe(false);
  });

  it('drops a microphone that arrives after the player left', async () => {
    const late = fakeTrack();
    let answer: (s: MediaStream) => void = () => undefined;
    const mic = createMic(() => new Promise((resolve) => (answer = resolve)));
    const opening = mic.open();
    mic.stop();
    answer(fakeStream(late));
    expect(await opening).toBeNull();
    expect(late.stopped).toBe(true);
  });
});
