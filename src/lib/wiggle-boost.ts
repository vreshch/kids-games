import { pelletAt } from './wiggle-food';
import { canBoost, type Snake } from './wiggle-snake';
import type { World } from './wiggle-world';

const BOOST_COST = 8;
const DROP_EVERY = 0.12;

/** Going fast costs mass, dropped behind the tail as a trail of dots. */
export function dropBoostTrail(world: World, snake: Snake, dt: number) {
  if (!canBoost(snake)) {
    snake.dropTimer = 0;
    return;
  }
  snake.mass -= BOOST_COST * dt;
  snake.dropTimer += dt;
  if (snake.dropTimer < DROP_EVERY) return;
  snake.dropTimer -= DROP_EVERY;
  const tail = snake.body[snake.body.length - 1];
  world.foods.push(pelletAt(world.rand, tail.x, tail.y, BOOST_COST * DROP_EVERY * 0.75));
}
