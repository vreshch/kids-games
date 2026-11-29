import { SEGMENT_SPACING, type Snake, type Vec } from '@/lib/wiggle-snake';
import type { Outfit } from '@/lib/wiggle-wedding';

/** Body beads: a white and ivory dress, or a black suit. */
export const OUTFIT_COLORS: Record<Outfit, readonly string[]> = {
  bride: ['#ffffff', '#fff1f2'],
  groom: ['#27272a', '#18181b'],
};

/** A point near the head, in head radii: `back` behind its centre and `side` to its left. */
function near(snake: Snake, r: number, back: number, side: number): Vec {
  const head = snake.body[0];
  const c = Math.cos(snake.angle);
  const s = Math.sin(snake.angle);
  return { x: head.x - c * back * r - s * side * r, y: head.y - s * back * r + c * side * r };
}

function dot(ctx: CanvasRenderingContext2D, p: Vec, r: number, color: string) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function shape(ctx: CanvasRenderingContext2D, points: Vec[], color: string) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** A row of pink pearls down the dress, like lace. */
function drawLace(ctx: CanvasRenderingContext2D, snake: Snake, r: number) {
  const { body } = snake;
  const from = Math.min(body.length - 1, Math.round((r * 1.4) / SEGMENT_SPACING));
  ctx.beginPath();
  ctx.moveTo(body[from].x, body[from].y);
  for (let i = from + 2; i < body.length; i += 2) ctx.lineTo(body[i].x, body[i].y);
  ctx.setLineDash([0.01, r * 0.9]);
  ctx.lineWidth = r * 0.4;
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
  ctx.stroke();
  ctx.setLineDash([]);
}

/** A see-through veil that flows back from the head, with a little flower crown on top. */
function drawVeil(ctx: CanvasRenderingContext2D, snake: Snake, r: number) {
  const at = (back: number, side: number) => near(snake, r, back, side);
  const [a, b, c, d, hem] = [at(0.25, 0.6), at(3, 1.5), at(3, -1.5), at(0.25, -0.6), at(4, 0)];
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.quadraticCurveTo(hem.x, hem.y, c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(237, 233, 254, 0.6)';
  ctx.fill();
  ctx.lineWidth = r * 0.12;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  for (const side of [-0.55, 0, 0.55]) {
    dot(ctx, at(0.3, side), r * 0.26, side === 0 ? '#fde68a' : '#f472b6');
  }
}

/** A round white shirt front and a black bow tie on it, just behind the head. */
function drawBowTie(ctx: CanvasRenderingContext2D, snake: Snake, r: number) {
  const at = (back: number, side: number) => near(snake, r, back, side);
  dot(ctx, at(1.15, 0), r * 0.8, '#ffffff');
  shape(ctx, [at(1.1, 0), at(0.8, 0.62), at(1.4, 0.62)], '#0a0a0a');
  shape(ctx, [at(1.1, 0), at(0.8, -0.62), at(1.4, -0.62)], '#0a0a0a');
  dot(ctx, at(1.1, 0), r * 0.17, '#e11d48');
}

/** The wedding clothes on top of a married player's snake. */
export function drawOutfit(ctx: CanvasRenderingContext2D, snake: Snake, r: number, outfit: Outfit) {
  if (outfit === 'groom') return drawBowTie(ctx, snake, r);
  drawLace(ctx, snake, r);
  drawVeil(ctx, snake, r);
}
