import { spawn, type ChildProcess } from 'node:child_process';

import { expect } from '@playwright/test';

const RELAY_HEALTH = 'http://127.0.0.1:3001/relay/health';

let relay: ChildProcess | null = null;

export const startRelay = () => startRelayWith({});

/** `env` adds to the relay's environment, e.g. `TURN_URLS` and `TURN_SECRET`. */
export async function startRelayWith(env: Record<string, string>) {
  relay = spawn('node', ['--experimental-strip-types', 'relay/relay.ts'], {
    env: { ...process.env, RELAY_ORIGINS: 'http://127.0.0.1:3100', ...env },
    stdio: 'inherit',
  });
  await expect(async () => expect((await fetch(RELAY_HEALTH)).ok).toBe(true)).toPass({
    timeout: 10_000,
  });
}

export async function stopRelay() {
  const running = relay;
  relay = null;
  if (!running || running.exitCode !== null) return;
  const gone = new Promise((resolve) => running.once('exit', resolve));
  running.kill('SIGTERM');
  await gone;
}

/** How many sockets the relay holds now. */
export async function relaySockets() {
  const health = (await (await fetch(RELAY_HEALTH)).json()) as { data: { sockets: number } };
  return health.data.sockets;
}
