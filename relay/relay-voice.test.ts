import { createHmac } from 'node:crypto';

import { afterEach, describe, expect, it } from 'vitest';

import { iceServers, turnFromEnv } from './relay';
import { connect, kit, start, stop } from './relay-harness';

afterEach(stop);

const TURN = { urls: ['turn:turn.example:3478?transport=udp'], secret: 's3cret' };
const NOW = 1_800_000_000_000;

/** Seated in the room with voice on, past the seat, ice and peers messages. */
async function talker(seat: 0 | 1) {
  const client = connect(`/relay/room1?seat=${seat}&tab=tab${seat}&voice=1`);
  expect(await client.next()).toEqual({ t: 'seat', seat });
  expect((await client.next()).t).toBe('ice');
  expect(await client.next()).toEqual({ t: 'peers', count: seat + 1 });
  return client;
}

describe('relay ice servers', () => {
  it('mints coturn REST credentials for a day and lists the same host as STUN', () => {
    const username = `${NOW / 1000 + 86_400}:room1`;
    const credential = createHmac('sha1', 's3cret').update(username).digest('base64');
    expect(iceServers(TURN, 'room1', NOW)).toEqual([
      { urls: ['stun:turn.example:3478'] },
      { urls: TURN.urls, username, credential },
    ]);
  });

  it('has no servers without TURN, and no STUN for TLS-only TURN', () => {
    expect(iceServers(null, 'room1', NOW)).toEqual([]);
    const tls = iceServers({ urls: ['turns:turn.example:5349'], secret: 'x' }, 'r', NOW);
    expect(tls).toHaveLength(1);
    expect(tls[0].urls).toEqual(['turns:turn.example:5349']);
  });

  it('reads TURN from the env only when both values are set', () => {
    const urls = 'turn:a.example:3478?transport=udp, turn:b.example:3478';
    expect(turnFromEnv({ TURN_URLS: urls, TURN_SECRET: 'k' })).toEqual({
      urls: ['turn:a.example:3478?transport=udp', 'turn:b.example:3478'],
      secret: 'k',
    });
    expect(turnFromEnv({ TURN_URLS: urls })).toBeNull();
    expect(turnFromEnv({ TURN_SECRET: 'k' })).toBeNull();
    expect(turnFromEnv({})).toBeNull();
  });
});

describe('relay voice signaling', () => {
  it('sends the ice servers right after the seat, with credentials for this room', async () => {
    await start({ turn: TURN, now: () => NOW });
    const host = connect('/relay/room1?voice=1');
    expect(await host.next()).toEqual({ t: 'seat', seat: 0 });
    expect(await host.next()).toEqual({ t: 'ice', servers: iceServers(TURN, 'room1', NOW) });
    expect(await host.next()).toEqual({ t: 'peers', count: 1 });
  });

  it('says in health whether TURN is set, never the secret', async () => {
    await start({ turn: TURN });
    const res = await fetch(`http://127.0.0.1:${kit.port}/relay/health`);
    const text = await res.text();
    expect((JSON.parse(text) as { data: { turn: boolean } }).data.turn).toBe(true);
    expect(text).not.toContain(TURN.secret);
  });

  it('sends an empty list without TURN', async () => {
    await start();
    const host = connect('/relay/room1?voice=1');
    await host.next();
    expect(await host.next()).toEqual({ t: 'ice', servers: [] });
  });

  it('passes call setup between two voice pages', async () => {
    await start();
    const host = await talker(0);
    const guest = await talker(1);
    await host.next();
    const offer = { t: 'rtc', n: 1, kind: 'offer', sdp: 'v=0' };
    host.ws.send(JSON.stringify(offer));
    expect(await guest.next()).toEqual(offer);
    const ice = { t: 'rtc', n: 1, kind: 'ice', candidate: { candidate: 'candidate:1 1 udp' } };
    guest.ws.send(JSON.stringify(ice));
    expect(await host.next()).toEqual(ice);
  });

  it('keeps voice messages from a page that does not know them', async () => {
    await start();
    const host = await talker(0);
    const old = connect('/relay/room1');
    expect(await old.next()).toEqual({ t: 'seat', seat: 1 });
    expect(await old.next()).toEqual({ t: 'peers', count: 2 });
    host.ws.send(JSON.stringify({ t: 'rtc', n: 1, kind: 'offer', sdp: 'v=0' }));
    host.ws.send(JSON.stringify({ t: 'snap', n: 2 }));
    expect(await old.next()).toEqual({ t: 'snap', n: 2 });
  });
});
