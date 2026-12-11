import { describe, expect, it } from 'vitest';

import {
  bombCells,
  cellsOf,
  isComplete,
  numbersLeft,
  PALETTE,
  pictureFromDrawing,
  SIZE,
} from './color-by-numbers';
import { PICTURES } from './color-by-numbers-pictures';

describe('pictures', () => {
  it('are 12 x 12 and use only palette numbers', () => {
    const nums = new Set(PALETTE.map((p) => p.num));
    for (const picture of PICTURES) {
      expect(picture.rows).toHaveLength(SIZE);
      for (const row of picture.rows) expect(row).toHaveLength(SIZE);
      for (const num of cellsOf(picture)) expect(nums.has(num)).toBe(true);
    }
  });

  it('have unique ids', () => {
    expect(new Set(PICTURES.map((p) => p.id)).size).toBe(PICTURES.length);
  });
});

describe('bombCells', () => {
  it('hits a circle around the tap and stays on the board', () => {
    const hit = bombCells(0, 0, 3);
    expect(hit).toContain(0);
    expect(hit).toContain(3);
    expect(hit).not.toContain(3 * SIZE + 3);
    expect(hit.every((i) => i >= 0 && i < SIZE * SIZE)).toBe(true);
  });

  it('paints a big circle in the middle', () => {
    expect(bombCells(6, 6, 3)).toHaveLength(29);
  });
});

describe('progress', () => {
  it('knows which numbers are left and when the picture is done', () => {
    const cells = [1, 2, 2];
    expect([...numbersLeft(cells, [true, false, false])]).toEqual([2]);
    expect(isComplete(cells, [true, true, false])).toBe(false);
    expect(isComplete(cells, [true, true, true])).toBe(true);
  });
});

describe('pictureFromDrawing', () => {
  it('keeps empty squares as 0 and the drawn colours as numbers', () => {
    const drawing = Array(SIZE * SIZE).fill(0);
    drawing[13] = 3;
    const picture = pictureFromDrawing(drawing, 'made-1');
    expect(picture.rows[1]).toBe('030000000000');
    expect(picture.id).toBe('made-1');
  });
});
