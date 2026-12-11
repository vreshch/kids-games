'use client';

import { useMemo, useState } from 'react';

import {
  BOMBS_PER_PICTURE,
  bombCells,
  cellsOf,
  hexOf,
  isComplete,
  numbersLeft,
  PALETTE,
  SIZE,
  type Picture,
} from '@/lib/color-by-numbers';
import {
  playBoom,
  playDab,
  playHooray,
  playNope,
  playPick,
  say,
  unlockCbnAudio,
} from '@/lib/color-by-numbers-audio';

import { Grid } from './grid';
import { Palette, ZoomButtons } from './palette';

const ROUND =
  'flex h-14 items-center justify-center gap-1 rounded-full px-4 text-2xl font-bold transition active:scale-90 disabled:opacity-30';

export function PaintBoard({ picture, onDone }: { picture: Picture; onDone: () => void }) {
  const cells = useMemo(() => cellsOf(picture), [picture]);
  const [painted, setPainted] = useState<boolean[]>(() => cells.map((num) => num === 0));
  const [chosen, setChosen] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [bombs, setBombs] = useState(BOMBS_PER_PICTURE);
  const [armed, setArmed] = useState(false);
  const [shake, setShake] = useState<number | null>(null);
  const [boom, setBoom] = useState<number[]>([]);
  const done = isComplete(cells, painted);
  const left = numbersLeft(cells, painted);
  const faded = new Set(PALETTE.map((p) => p.num).filter((n) => !left.has(n)));

  const finishIfDone = (next: boolean[]) => {
    setPainted(next);
    if (!isComplete(cells, next)) return;
    playHooray();
    say(`Hooray! You painted the ${picture.name}!`);
    onDone();
  };

  const tap = (i: number) => {
    unlockCbnAudio();
    if (done) return;
    if (armed) {
      const hit = bombCells(Math.floor(i / SIZE), i % SIZE);
      playBoom();
      setArmed(false);
      setBombs((b) => b - 1);
      setBoom(hit);
      setTimeout(() => setBoom([]), 500);
      return finishIfDone(painted.map((p, j) => p || hit.includes(j)));
    }
    if (painted[i]) return;
    if (chosen === null) return say('Pick a colour first');
    if (cells[i] !== chosen) {
      playNope();
      say(`This one is number ${cells[i]}`);
      setShake(i);
      setTimeout(() => setShake(null), 450);
      return;
    }
    playDab();
    finishIfDone(painted.map((p, j) => p || j === i));
  };

  const choose = (num: number) => {
    unlockCbnAudio();
    playPick();
    setArmed(false);
    setChosen(num);
    say(String(num));
  };

  const armBomb = () => {
    unlockCbnAudio();
    setArmed((a) => !a);
    say('Tap the picture to drop the bomb!');
  };

  const gridCells = cells.map((num, i) => ({
    fill: painted[i] ? hexOf(num) : null,
    label: painted[i] ? null : num,
    glow: !painted[i] && num === chosen,
  }));

  return (
    <div className="flex flex-col items-center gap-4">
      <Grid cells={gridCells} zoom={zoom} shake={shake} boom={boom} onTap={tap} />
      {done ? null : (
        <Palette chosen={armed ? null : chosen} faded={faded} showNumbers onChoose={choose} />
      )}
      <div className="flex items-center gap-3">
        <ZoomButtons zoom={zoom} onZoom={setZoom} />
        <button
          type="button"
          aria-label={`Bomb, ${bombs} left`}
          disabled={bombs === 0 || done}
          onClick={armBomb}
          className={`${ROUND} ${armed ? 'animate-bob bg-red-500 text-white' : 'bg-neutral-700 text-white'}`}
        >
          💣 <span className="text-xl">{bombs}</span>
        </button>
      </div>
    </div>
  );
}
