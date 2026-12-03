import { afterEach, describe, expect, it } from 'vitest';

import { CLOSE } from './relay';
import { connect, kit, start, stop } from './relay-harness';

afterEach(stop);

describe('relay', () => {
  it('seats the host first, the guest second, and tells both how many are in', async () => {
    await start();
    const host = connect();
    expect(await host.next()).toEqual({ t: 'seat', seat: 0 });
    expect(await host.next()).toEqual({ t: 'peers', count: 1 });
    const guest = connect();
    expect(await guest.next()).toEqual({ t: 'seat', seat: 1 });
    expect(await guest.next()).toEqual({ t: 'peers', count: 2 });
    expect(await host.next()).toEqual({ t: 'peers', count: 2 });
  });

  it('passes a message to the other seat only', async () => {
    await start();
    const host = connect();
    await host.next();
    await host.next();
    const guest = connect();
    await guest.next();
    await guest.next();
    await host.next();
    host.ws.send(JSON.stringify({ t: 'snap', n: 1 }));
    guest.ws.send(JSON.stringify({ t: 'input', n: 2 }));
    expect(await guest.next()).toEqual({ t: 'snap', n: 1 });
    expect(await host.next()).toEqual({ t: 'input', n: 2 });
  });

  it('turns a third player away and keeps rooms apart', async () => {
    await start();
    const host = connect();
    await host.next();
    const guest = connect();
    await guest.next();
    expect(await connect().closed).toBe(CLOSE.full);
    const other = connect('/relay/room2');
    expect(await other.next()).toEqual({ t: 'seat', seat: 0 });
  });

  it('frees the seat when a player leaves, so a refresh gets it back', async () => {
    await start();
    const host = connect();
    await host.next();
    await host.next();
    const guest = connect();
    await guest.next();
    await host.next();
    guest.ws.close();
    expect(await host.next()).toEqual({ t: 'peers', count: 1 });
    expect(await connect().next()).toEqual({ t: 'seat', seat: 1 });
  });

  it('gives each player the seat it claims, whoever comes back first after a restart', async () => {
    await start();
    const guest = connect('/relay/room1?seat=1');
    expect(await guest.next()).toEqual({ t: 'seat', seat: 1 });
    expect(await guest.next()).toEqual({ t: 'peers', count: 1 });
    const host = connect('/relay/room1?seat=0');
    expect(await host.next()).toEqual({ t: 'seat', seat: 0 });
    expect(await host.next()).toEqual({ t: 'peers', count: 2 });
    expect(await guest.next()).toEqual({ t: 'peers', count: 2 });
  });

  it('hands a claimed seat to the newcomer and tells the old socket why it went', async () => {
    await start();
    const stale = connect('/relay/room1?seat=0&tab=tab1');
    await stale.next();
    const back = connect('/relay/room1?seat=0&tab=tab1');
    expect(await back.next()).toEqual({ t: 'seat', seat: 0 });
    expect(await back.next()).toEqual({ t: 'peers', count: 1 });
    expect(await stale.closed).toBe(CLOSE.replaced);
    expect(await connect().next()).toEqual({ t: 'seat', seat: 1 });
  });

  it('turns away another tab that claims a seat in use', async () => {
    await start();
    const host = connect('/relay/room1?seat=0&tab=tab1');
    await host.next();
    const guest = connect('/relay/room1?seat=1&tab=tab2');
    await guest.next();
    expect(await connect('/relay/room1?seat=1&tab=tab3').closed).toBe(CLOSE.full);
    expect(await connect('/relay/room1?seat=0').closed).toBe(CLOSE.full);
    guest.ws.send(JSON.stringify({ t: 'input', n: 1 }));
    expect(await host.next()).toEqual({ t: 'peers', count: 1 });
    expect(await host.next()).toEqual({ t: 'peers', count: 2 });
    expect(await host.next()).toEqual({ t: 'input', n: 1 });
  });

  it('ignores a seat claim it does not know', async () => {
    await start();
    expect(await connect('/relay/room1?seat=7').next()).toEqual({ t: 'seat', seat: 0 });
  });

  it('refuses a wrong origin and a bad room name', async () => {
    await start();
    expect(await connect('/relay/room1', 'https://evil.example').closed).toBe(-1);
    expect(await connect('/relay/NOT_OK').closed).toBe(-1);
    expect(await connect('/other').closed).toBe(-1);
  });

  it('ends a room after one day and lets the name be used again', async () => {
    let clock = 0;
    await start({ maxAgeMs: 1000, now: () => clock });
    const host = connect();
    await host.next();
    clock = 999;
    kit.relay!.sweep();
    clock = 1000;
    kit.relay!.sweep();
    expect(await host.closed).toBe(CLOSE.expired);
    expect(await connect().next()).toEqual({ t: 'seat', seat: 0 });
  });

  it('replaces a stale room when someone joins it late', async () => {
    let clock = 0;
    await start({ maxAgeMs: 1000, now: () => clock });
    const host = connect();
    await host.next();
    clock = 5000;
    const late = connect();
    expect(await host.closed).toBe(CLOSE.expired);
    expect(await late.next()).toEqual({ t: 'seat', seat: 0 });
  });

  it('drops a socket that stops answering pings', async () => {
    await start({ origins: ['*'] });
    const host = connect('/relay/room1', 'https://anything.example');
    await host.next();
    host.ws.pong = () => undefined;
    host.ws.removeAllListeners('ping');
    kit.relay!.sweep();
    kit.relay!.sweep();
    expect(await host.closed).not.toBe(1000);
  });

  it('reports health with the commit and live counts', async () => {
    await start();
    const host = connect();
    await host.next();
    const res = await fetch(`http://127.0.0.1:${kit.port}/relay/health`);
    const body = (await res.json()) as { data: Record<string, unknown> };
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(body.data).toMatchObject({
      status: 'ok',
      version: 'abcdef1234',
      rooms: 1,
      sockets: 1,
      turn: false,
    });
    expect((await fetch(`http://127.0.0.1:${kit.port}/nope`)).status).toBe(404);
  });
});
