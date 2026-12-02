import type { AddressInfo } from 'node:net';

import { WebSocket } from 'ws';

import { createRelay, type RelayOptions } from './relay';

type Message = { t: string; seat?: number; count?: number; n?: number; servers?: unknown };
export const ORIGIN = 'https://games.example';
/** The relay under test and its port, for the tests that need them. */
export const kit = { relay: null as ReturnType<typeof createRelay> | null, port: 0 };

export async function start(options: Partial<RelayOptions> = {}) {
  const relay = createRelay({ origins: [ORIGIN], version: 'abcdef1234', ...options });
  kit.relay = relay;
  await new Promise<void>((resolve) => relay.server.listen(0, '127.0.0.1', resolve));
  kit.port = (relay.server.address() as AddressInfo).port;
}

export async function stop() {
  await kit.relay?.close();
  kit.relay = null;
}

/** A client that queues what it hears, so tests can await the next message or the close. */
export function connect(path = '/relay/room1', origin = ORIGIN) {
  const ws = new WebSocket(`ws://127.0.0.1:${kit.port}${path}`, { origin });
  const inbox: Message[] = [];
  const waiting: ((message: Message) => void)[] = [];
  ws.on('message', (data) => {
    const message = JSON.parse(data.toString()) as Message;
    const next = waiting.shift();
    if (next) next(message);
    else inbox.push(message);
  });
  const closed = new Promise<number>((resolve) => {
    ws.on('close', (code) => resolve(code));
    ws.on('error', () => resolve(-1));
  });
  const next = () =>
    inbox.length > 0
      ? Promise.resolve(inbox.shift()!)
      : new Promise<Message>((resolve) => waiting.push(resolve));
  return { ws, next, closed };
}
