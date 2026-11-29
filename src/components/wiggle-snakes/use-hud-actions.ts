import type { RefObject } from 'react';

import { trackEvent } from '@/lib/analytics';
import { playSuper } from '@/lib/wiggle-audio';
import type { NetEvent } from '@/lib/wiggle-net';
import { activateSuper, superState } from '@/lib/wiggle-rules';
import { marry, type Outfit } from '@/lib/wiggle-wedding';
import type { World } from '@/lib/wiggle-world';

import type { Duo } from './use-duo';
import type { Mode } from './use-wiggle-game';

type Deps = {
  worldRef: RefObject<World | null>;
  modeRef: RefObject<Mode>;
  duo: Pick<Duo, 'askSuper' | 'askWedding' | 'record'>;
  onEvent: (event: NetEvent) => void;
};

const GAME = { game: 'wiggle-snakes' };

/** The in-game buttons: super, and the 💍 that marries the two friends. */
export function useHudActions({ worldRef, modeRef, duo, onEvent }: Deps) {
  const worldNow = () => worldRef.current;
  const mode = () => modeRef.current;
  /** Host: marry, tell the friend, and throw the party here too. */
  const wed = (seat: number, outfit: Outfit) => {
    const world = worldNow();
    const event = world && marry(world, seat, outfit);
    if (!event) return;
    duo.record(event);
    onEvent(event);
  };

  const pickOutfit = (outfit: Outfit) => {
    if (mode() === 'guest') duo.askWedding(outfit);
    else if (mode() === 'host') wed(0, outfit);
    trackEvent('wedding', { ...GAME, outfit });
  };

  const pressSuper = () => {
    const world = worldNow();
    if (!world) return;
    if (mode() === 'guest') {
      if (!superState(world, 1).ready || !world.players[1]?.alive) return;
      duo.askSuper();
    } else if (!activateSuper(world, 0)) return;
    playSuper();
    trackEvent('super_power', GAME);
  };

  return { wed, pickOutfit, pressSuper };
}
