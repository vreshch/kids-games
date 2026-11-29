import { describe, expect, it } from 'vitest';

import {
  applySnapshot,
  concerns,
  mergeSnapshots,
  snapshot,
  type Snapshot,
  type WiggleMessage,
} from './wiggle-net';
import { brideSeat, endWedding, marry, outfitOf } from './wiggle-wedding';
import { createWorld, removePlayer, spawnPlayer } from './wiggle-world';

const box = { x: 0, y: 0, w: 4000, h: 4000 };
const overTheWire = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;

function duo() {
  const world = createWorld(8, () => 0.5);
  world.snakes = [];
  world.foods = [];
  spawnPlayer(world, 2, 0);
  spawnPlayer(world, 4, 1);
  return world;
}

describe('wedding outfits', () => {
  it('dresses the tapper as picked and the friend in the other outfit', () => {
    expect([brideSeat(0, 'bride'), brideSeat(0, 'groom')]).toEqual([0, 1]);
    expect([brideSeat(1, 'bride'), brideSeat(1, 'groom')]).toEqual([1, 0]);
    const world = duo();
    expect(marry(world, 1, 'groom')).toEqual({ type: 'wedding', bride: 0 });
    expect([outfitOf(world, 0), outfitOf(world, 1), outfitOf(world, null)]).toEqual([
      'bride',
      'groom',
      null,
    ]);
  });

  it('needs both friends in the arena', () => {
    const world = duo();
    removePlayer(world, 1);
    expect(marry(world, 0, 'bride')).toBeNull();
    expect(outfitOf(world, 0)).toBeNull();
  });

  it('keeps the outfits through a respawn and takes them off when the room ends', () => {
    const world = duo();
    marry(world, 0, 'bride');
    world.players[0]!.alive = false;
    spawnPlayer(world, 2, 0);
    expect(outfitOf(world, 0)).toBe('bride');
    endWedding(world);
    expect([outfitOf(world, 0), outfitOf(world, 1)]).toEqual([null, null]);
  });
});

describe('wedding over the wire', () => {
  it('sends the bride seat in the snapshot only while married', () => {
    const world = duo();
    expect('w' in snapshot(world, box, [])).toBe(false);
    const event = marry(world, 1, 'bride')!;
    const guest = createWorld(8);
    const events = applySnapshot(guest, overTheWire(snapshot(world, box, [event])));
    expect(guest.wedding).toBe(1);
    expect(events).toEqual([{ type: 'wedding', bride: 1 }]);
    endWedding(world);
    applySnapshot(guest, overTheWire(snapshot(world, box, [])));
    expect(outfitOf(guest, 1)).toBeNull();
  });

  it('forwards the party to the friend and never drops it in a pile-up', () => {
    const party = { type: 'wedding', bride: 0 } as const;
    expect(concerns(party, 1)).toBe(true);
    const older = { ...snapshot(duo(), box, []), events: [party] } as Snapshot;
    const newer = snapshot(duo(), box, []);
    expect(mergeSnapshots(older, newer).events).toEqual([party]);
  });

  it('asks the host with a tiny message', () => {
    const message: WiggleMessage = { t: 'wed', outfit: 'bride' };
    expect(JSON.stringify(overTheWire(message)).length).toBeLessThan(40);
  });
});
