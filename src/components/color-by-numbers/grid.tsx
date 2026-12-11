'use client';

import { useEffect, useState } from 'react';

import { SIZE } from '@/lib/color-by-numbers';

export type GridCell = { fill: string | null; label: number | null; glow: boolean };

/** Board width that fits the phone; zoom multiplies it and the box scrolls. */
function useBoardWidth() {
  const [width, setWidth] = useState(360);
  useEffect(() => {
    const fit = () => setWidth(Math.min(window.innerWidth - 24, 440));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return width;
}

export function Grid({
  cells,
  zoom,
  shake,
  boom,
  onTap,
}: {
  cells: GridCell[];
  zoom: number;
  shake: number | null;
  boom: number[];
  onTap: (index: number) => void;
}) {
  const width = useBoardWidth();
  const cellPx = ((width - 8) * zoom) / SIZE;
  return (
    <div
      className="touch-manipulation overflow-auto rounded-2xl border-4 border-neutral-700 bg-white"
      style={{ width, height: width }}
    >
      <div
        className="grid"
        style={{ gridTemplateColumns: `repeat(${SIZE}, ${cellPx}px)`, width: cellPx * SIZE }}
      >
        {cells.map((cell, i) => (
          <button
            key={i}
            type="button"
            aria-label={cell.label ? `Square number ${cell.label}` : 'Square'}
            onClick={() => onTap(i)}
            className={`flex items-center justify-center border border-neutral-300 font-extrabold text-neutral-700 transition-colors duration-300 ${
              shake === i ? 'animate-shake' : ''
            } ${boom.includes(i) ? 'animate-spl-pop' : ''}`}
            style={{
              height: cellPx,
              fontSize: cellPx * 0.55,
              backgroundColor: cell.fill ?? (cell.glow ? '#d4d4d8' : '#ffffff'),
            }}
          >
            {cell.label}
          </button>
        ))}
      </div>
    </div>
  );
}
