import { cellsOf, hexOf, SIZE, type Picture } from '@/lib/color-by-numbers';

/** A small preview; pictures not painted yet show pale so the done ones pop. */
function Thumb({ picture, done }: { picture: Picture; done: boolean }) {
  const cells = cellsOf(picture);
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full" shapeRendering="crispEdges">
      {cells.map((num, i) => (
        <rect
          key={i}
          x={i % SIZE}
          y={Math.floor(i / SIZE)}
          width={1}
          height={1}
          fill={hexOf(num)}
          opacity={done ? 1 : 0.35}
        />
      ))}
    </svg>
  );
}

export function Gallery({
  pictures,
  done,
  onPick,
  onMake,
}: {
  pictures: Picture[];
  done: string[];
  onPick: (picture: Picture) => void;
  onMake: () => void;
}) {
  const tile =
    'relative aspect-square overflow-hidden rounded-2xl border-4 border-neutral-700 bg-white transition active:scale-95';
  return (
    <div className="flex w-full max-w-[440px] flex-col items-center gap-4 px-3">
      <span className="bg-gradient-to-r from-sky-300 via-pink-300 to-amber-200 bg-clip-text text-4xl font-extrabold text-transparent">
        Color by Numbers
      </span>
      <div className="grid w-full grid-cols-3 gap-3">
        <button
          type="button"
          aria-label="Make your own picture"
          onClick={onMake}
          className={`${tile} flex items-center justify-center bg-neutral-800 text-5xl text-white`}
        >
          ✏️
        </button>
        {pictures.map((picture) => (
          <button
            key={picture.id}
            type="button"
            aria-label={`Paint the ${picture.name}`}
            onClick={() => onPick(picture)}
            className={tile}
          >
            <Thumb picture={picture} done={done.includes(picture.id)} />
            {done.includes(picture.id) ? (
              <span className="absolute top-1 right-1 text-2xl">⭐</span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}
