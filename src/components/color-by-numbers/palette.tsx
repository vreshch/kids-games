import { PALETTE } from '@/lib/color-by-numbers';

export function Palette({
  chosen,
  faded,
  showNumbers,
  onChoose,
}: {
  chosen: number | null;
  faded?: Set<number>;
  showNumbers: boolean;
  onChoose: (num: number) => void;
}) {
  return (
    <div className="grid w-full max-w-[440px] grid-cols-9 gap-1.5">
      {PALETTE.map((paint) => (
        <button
          key={paint.num}
          type="button"
          aria-label={`Colour ${paint.num}, ${paint.name}`}
          onClick={() => onChoose(paint.num)}
          className={`flex aspect-square items-center justify-center rounded-full border-2 border-neutral-600 text-xl font-extrabold text-neutral-900 transition active:scale-90 ${
            chosen === paint.num ? 'scale-115 ring-4 ring-white' : ''
          } ${faded?.has(paint.num) ? 'opacity-25' : ''}`}
          style={{ backgroundColor: paint.hex }}
        >
          {showNumbers ? paint.num : null}
        </button>
      ))}
    </div>
  );
}

const ZOOMS = [1, 1.6, 2.4];

/** Big round buttons under the board: zoom in, zoom out. */
export function ZoomButtons({ zoom, onZoom }: { zoom: number; onZoom: (zoom: number) => void }) {
  const at = ZOOMS.indexOf(zoom);
  const button =
    'flex h-14 w-14 items-center justify-center rounded-full bg-neutral-700 text-3xl font-bold text-white transition active:scale-90 disabled:opacity-30';
  return (
    <div className="flex gap-3">
      <button
        type="button"
        aria-label="Zoom out"
        disabled={at <= 0}
        onClick={() => onZoom(ZOOMS[at - 1])}
        className={button}
      >
        −
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        disabled={at >= ZOOMS.length - 1}
        onClick={() => onZoom(ZOOMS[at + 1])}
        className={button}
      >
        +
      </button>
    </div>
  );
}
