'use client';

import { useState, type CSSProperties, type PointerEvent } from 'react';

import type { Outfit } from '@/lib/wiggle-wedding';

const stopSteer = (e: PointerEvent) => e.stopPropagation();
const CHOICES: { outfit: Outfit; label: string }[] = [
  { outfit: 'bride', label: '👰 Bride' },
  { outfit: 'groom', label: '🤵 Groom' },
];

/** The 💍 under the map: tap it, then say who you are; the friend gets the other outfit. */
export function WeddingButton({ onPick }: { onPick: (outfit: Outfit) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="absolute top-28 left-3 flex flex-col items-start gap-2">
      <button
        type="button"
        aria-label="Wedding"
        aria-expanded={open}
        onPointerDown={stopSteer}
        onClick={() => setOpen(!open)}
        className={`flex h-16 w-16 touch-manipulation items-center justify-center rounded-full border-2 text-4xl transition active:scale-90 ${
          open ? 'border-white bg-pink-400/60' : 'border-pink-200/60 bg-pink-400/25'
        }`}
      >
        💍
      </button>
      {open &&
        CHOICES.map(({ outfit, label }) => (
          <button
            key={outfit}
            type="button"
            onPointerDown={stopSteer}
            onClick={() => {
              setOpen(false);
              onPick(outfit);
            }}
            className="h-16 w-40 touch-manipulation rounded-2xl border-2 border-white/70 bg-white/90 text-2xl font-bold text-pink-700 shadow-lg transition active:scale-95"
          >
            {label}
          </button>
        ))}
    </div>
  );
}

const COLORS = ['#f472b6', '#facc15', '#38bdf8', '#4ade80', '#c084fc', '#ffffff'];
const HEARTS = ['💖', '💕', '❤️', '💗'];
const PIECES = Array.from({ length: 36 }, (_, i) => {
  const angle = i * 2.39996;
  const dist = 90 + ((i * 53) % 150);
  return { i, dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist - 40, spin: (i % 7) * 60 };
});

/** Hearts and confetti fly out from the middle of the screen; they never catch a tap. */
export function WeddingParty() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {PIECES.map(({ i, dx, dy, spin }) => (
        <span
          key={i}
          className="animate-wedding-burst absolute top-1/2 left-1/2"
          style={
            {
              '--dx': `${dx}px`,
              '--dy': `${dy}px`,
              '--spin': `${spin}deg`,
              animationDelay: `${(i % 6) * 0.04}s`,
            } as CSSProperties
          }
        >
          {i % 2 === 0 ? (
            <span className="text-3xl">{HEARTS[(i / 2) % HEARTS.length]}</span>
          ) : (
            <span
              className="block h-3 w-2 rounded-sm"
              style={{ background: COLORS[i % COLORS.length] }}
            />
          )}
        </span>
      ))}
    </div>
  );
}
