'use client';

import { useEffect, useReducer, useState } from 'react';

import { pictureFromDrawing, type Picture } from '@/lib/color-by-numbers';
import { PICTURES } from '@/lib/color-by-numbers-pictures';
import { loadSave, writeSave, type CbnSave } from '@/lib/color-by-numbers-save';

import { Gallery } from './gallery';
import { Maker } from './maker';
import { PaintBoard } from './paint-board';

type View = { kind: 'gallery' } | { kind: 'make' } | { kind: 'paint'; picture: Picture };

export function ColorByNumbersGame() {
  const [view, setView] = useState<View>({ kind: 'gallery' });
  const [save, setSave] = useReducer((_: CbnSave, next: CbnSave) => next, { made: [], done: [] });

  useEffect(() => {
    setSave(loadSave());
  }, []);

  const update = (next: CbnSave) => {
    setSave(next);
    writeSave(next);
  };

  const markDone = (id: string) => {
    if (!save.done.includes(id)) update({ ...save, done: [...save.done, id] });
  };

  const saveDrawing = (drawing: number[]) => {
    const picture = pictureFromDrawing(drawing, `made-${Date.now()}`);
    update({ ...save, made: [picture, ...save.made] });
    setView({ kind: 'paint', picture });
  };

  const back = (
    <button
      type="button"
      aria-label="Back to all pictures"
      onClick={() => setView({ kind: 'gallery' })}
      className="flex h-12 items-center gap-2 self-start rounded-full bg-neutral-800 px-4 text-2xl text-white transition active:scale-90"
    >
      🖼️
    </button>
  );

  return (
    <div className="flex w-full flex-col items-center gap-3 px-3">
      {view.kind === 'gallery' ? (
        <Gallery
          pictures={[...save.made, ...PICTURES]}
          done={save.done}
          onPick={(picture) => setView({ kind: 'paint', picture })}
          onMake={() => setView({ kind: 'make' })}
        />
      ) : null}
      {view.kind === 'make' ? (
        <>
          {back}
          <Maker onSave={saveDrawing} />
        </>
      ) : null}
      {view.kind === 'paint' ? (
        <>
          {back}
          <PaintBoard
            key={view.picture.id}
            picture={view.picture}
            onDone={() => markDone(view.picture.id)}
          />
        </>
      ) : null}
    </div>
  );
}
