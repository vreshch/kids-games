import { ColorByNumbersGame } from '@/components/color-by-numbers/color-by-numbers-game';
import { GameShell } from '@/components/game-shell';
import { GameJsonLd } from '@/components/json-ld';
import { gameMetadata } from '@/lib/games';

export const metadata = gameMetadata('color-by-numbers');

export default function ColorByNumbersPage() {
  return (
    <GameShell>
      <GameJsonLd slug="color-by-numbers" />
      <ColorByNumbersGame />
    </GameShell>
  );
}
