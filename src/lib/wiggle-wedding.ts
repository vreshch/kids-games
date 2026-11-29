import type { NetEvent } from './wiggle-net';
import type { World } from './wiggle-world';

/** What a player wears after the 💍 tap: a white dress and veil, or a black suit and bow tie. */
export type Outfit = 'bride' | 'groom';

/** The bride's seat when the player in `seat` picks `outfit`; the other seat is the groom. */
export const brideSeat = (seat: number, outfit: Outfit) => (outfit === 'bride' ? seat : 1 - seat);

/** Host: the two friends marry. Only while both are in the arena; returns the party event. */
export function marry(world: World, seat: number, outfit: Outfit): NetEvent | null {
  if (!world.players[0] || !world.players[1]) return null;
  world.wedding = brideSeat(seat, outfit);
  return { type: 'wedding', bride: world.wedding };
}

/** The friend left (or the game went solo): both take the outfits off. */
export function endWedding(world: World) {
  delete world.wedding;
}

/** The outfit of the snake in `seat`; bots and unmarried players have none. */
export function outfitOf(world: World, seat: number | null): Outfit | null {
  if (seat === null || world.wedding === undefined) return null;
  return seat === world.wedding ? 'bride' : 'groom';
}
