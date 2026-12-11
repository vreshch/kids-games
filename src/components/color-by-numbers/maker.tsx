'use client';

import { useState } from 'react';

import { hexOf, SIZE } from '@/lib/color-by-numbers';
import { playDab, playPick, say, unlockCbnAudio } from '@/lib/color-by-numbers-audio';

import { Grid } from './grid';
import { Palette, ZoomButtons } from './palette';

/** A blank board: the child draws anything, then it becomes a colour-by-numbers picture. */
export function Maker({ onSave }: { onSave: (drawing: number[]) => void }) {
  const [drawing, setDrawing] = useState<number[]>(() => Array(SIZE * SIZE).fill(0));
  const [chosen, setChosen] = useState(3);
  const [zoom, setZoom] = useState(1);
  const empty = drawing.every((n) => n === 0);

  const tap = (i: number) => {
    unlockCbnAudio();
    playDab();
    setDrawing((d) => d.map((n, j) => (j === i ? (n === chosen ? 0 : chosen) : n)));
  };

  const choose = (num: number) => {
    unlockCbnAudio();
    playPick();
    setChosen(num);
  };

  const save = () => {
    say('Now paint it by numbers!');
    onSave(drawing);
  };

  const cells = drawing.map((n) => ({ fill: n ? hexOf(n) : null, label: null, glow: false }));

  return (
    <div className="flex flex-col items-center gap-4">
      <Grid cells={cells} zoom={zoom} shake={null} boom={[]} onTap={tap} />
      <Palette chosen={chosen} showNumbers={false} onChoose={choose} />
      <div className="flex items-center gap-3">
        <ZoomButtons zoom={zoom} onZoom={setZoom} />
        <button
          type="button"
          aria-label="Done, make it a picture"
          disabled={empty}
          onClick={save}
          className="flex h-14 w-20 items-center justify-center rounded-full bg-emerald-400 text-3xl text-neutral-950 transition active:scale-90 disabled:opacity-30"
        >
          ✓
        </button>
      </div>
    </div>
  );
}
