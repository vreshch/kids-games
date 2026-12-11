import type { Picture } from './color-by-numbers';

const KEY = 'color-by-numbers-v1';

export type CbnSave = { made: Picture[]; done: string[] };

const EMPTY: CbnSave = { made: [], done: [] };

export function loadSave(): CbnSave {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const data = JSON.parse(raw) as Partial<CbnSave>;
    return { made: data.made ?? [], done: data.done ?? [] };
  } catch {
    return EMPTY;
  }
}

export function writeSave(save: CbnSave) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // private mode or full storage: the game still works, it just forgets
  }
}
