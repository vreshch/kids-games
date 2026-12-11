export type Paint = { num: number; name: string; hex: string };

export type Picture = { id: string; name: string; rows: string[] };

export const PALETTE: Paint[] = [
  { num: 1, name: 'blue', hex: '#93c5fd' },
  { num: 2, name: 'yellow', hex: '#fde047' },
  { num: 3, name: 'red', hex: '#ef4444' },
  { num: 4, name: 'pink', hex: '#f9a8d4' },
  { num: 5, name: 'brown', hex: '#a16207' },
  { num: 6, name: 'green', hex: '#22c55e' },
  { num: 7, name: 'black', hex: '#1f2937' },
  { num: 8, name: 'white', hex: '#ffffff' },
  { num: 9, name: 'orange', hex: '#fb923c' },
];

export const SIZE = 12;
export const BOMBS_PER_PICTURE = 3;
export const BOMB_RADIUS = 3;

export const hexOf = (num: number) => PALETTE.find((p) => p.num === num)?.hex ?? '#ffffff';

/** Flattens the rows into one number per square, left to right, top to bottom. */
export function cellsOf(picture: Picture): number[] {
  return picture.rows.join('').split('').map(Number);
}

/** Indexes of every square inside the bomb circle around (row, col). */
export function bombCells(row: number, col: number, radius = BOMB_RADIUS): number[] {
  const hit: number[] = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if ((r - row) ** 2 + (c - col) ** 2 <= radius * radius) hit.push(r * SIZE + c);
  return hit;
}

export function isComplete(cells: number[], painted: boolean[]) {
  return cells.every((_, i) => painted[i]);
}

/** Numbers that still have unpainted squares, so finished colours can fade. */
export function numbersLeft(cells: number[], painted: boolean[]) {
  return new Set(cells.filter((_, i) => !painted[i]));
}

/** Turns a grid the child drew into a picture; empty squares stay 0, already done. */
export function pictureFromDrawing(drawing: number[], id: string): Picture {
  const rows: string[] = [];
  for (let r = 0; r < SIZE; r++) rows.push(drawing.slice(r * SIZE, (r + 1) * SIZE).join(''));
  return { id, name: 'my picture', rows };
}
