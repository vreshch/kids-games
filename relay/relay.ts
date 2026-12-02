import { createHmac } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { fileURLToPath } from 'node:url';

import { WebSocketServer, type WebSocket } from 'ws';

const ROOM_PATH = /^\/relay\/([a-z0-9]{4,12})$/;
const SEAT_PARAM = /^[01]$/;
const TAB_PARAM = /^[a-z0-9]{4,16}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ROOMS = 500;
const MAX_PAYLOAD = 64 * 1024;
const SWEEP_MS = 25_000;
const RTC_PREFIX = '{"t":"rtc"';

/** Why the relay closed a socket; the game shows a message for each. */
export const CLOSE = { full: 4001, expired: 4002, busy: 4003, replaced: 4004 } as const;

/** A coturn server with `use-auth-secret`: the relay mints its passwords. */
export type Turn = { urls: string[]; secret: string };

export type RelayOptions = {
  /** Allowed `Origin` headers; `*` allows any. */
  origins: string[];
  maxAgeMs?: number;
  now?: () => number;
  version?: string;
  turn?: Turn | null;
};

/** `TURN_URLS` (comma list) and `TURN_SECRET`; without both there is no TURN. */
export function turnFromEnv(env: Record<string, string | undefined>): Turn | null {
  const urls = env.TURN_URLS?.match(/[^\s,]+/g) ?? [];
  return urls.length > 0 && env.TURN_SECRET ? { urls, secret: env.TURN_SECRET } : null;
}

/** coturn REST credentials (`<expiry>:<room>`, base64 HMAC-SHA1) and the same hosts as STUN. */
export function iceServers(turn: Turn | null | undefined, room: string, nowMs: number) {
  if (!turn) return [];
  const username = `${Math.floor((nowMs + DAY_MS) / 1000)}:${room}`;
  const credential = createHmac('sha1', turn.secret).update(username).digest('base64');
  const stun = [...new Set(turn.urls.flatMap((url) => /^turn:([^?]+)/.exec(url)?.[1] ?? []))];
  return [
    ...(stun.length > 0 ? [{ urls: stun.map((host) => `stun:${host}`) }] : []),
    { urls: turn.urls, username, credential },
  ];
}

/** Seat 0 is the host, seat 1 the guest; `tabs` says which browser tab sits where. */
type Room = {
  createdAt: number;
  seats: [WebSocket | null, WebSocket | null];
  tabs: [string, string];
};
/** A seat a client asks for, and the tab id that lets it take its own seat back. */
type Claim = { seat: number; tab: string } | null;

export function createRelay(options: RelayOptions) {
  const { origins, maxAgeMs = DAY_MS, now = Date.now, version = '', turn = null } = options;
  const rooms = new Map<string, Room>();
  const alive = new WeakSet<WebSocket>();
  // pages from before voice chat would hand its messages to the game
  const talkers = new WeakSet<WebSocket>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD });

  const tell = (ws: WebSocket | null, message: object) => ws?.send(JSON.stringify(message));
  const countOf = (room: Room) => room.seats.filter(Boolean).length;
  const announce = (room: Room) =>
    room.seats.forEach((ws) => tell(ws, { t: 'peers', count: countOf(room) }));

  function leave(id: string, room: Room, seat: number, ws: WebSocket) {
    if (room.seats[seat] !== ws) return;
    room.seats[seat] = null;
    if (countOf(room) === 0 && rooms.get(id) === room) rooms.delete(id);
    else announce(room);
  }

  function closeRoom(id: string, room: Room) {
    rooms.delete(id);
    room.seats.forEach((ws) => ws?.close(CLOSE.expired, 'room expired'));
  }

  function openRoom(id: string): Room | null {
    const old = rooms.get(id);
    if (old && now() - old.createdAt < maxAgeMs) return old;
    if (old) closeRoom(id, old);
    if (rooms.size >= MAX_ROOMS) return null;
    const room: Room = { createdAt: now(), seats: [null, null], tabs: ['', ''] };
    rooms.set(id, room);
    return room;
  }

  /** The claimed seat if free, or held by the same tab (a stale socket); else none. */
  function seatFor(room: Room, claim: Claim) {
    if (!claim) return room.seats.indexOf(null);
    const held = room.seats[claim.seat];
    if (held && (!claim.tab || room.tabs[claim.seat] !== claim.tab)) return -1;
    held?.close(CLOSE.replaced, 'seat taken over');
    room.tabs[claim.seat] = claim.tab;
    return claim.seat;
  }

  function forward(to: WebSocket | null, text: string) {
    if (to && (talkers.has(to) || !text.startsWith(RTC_PREFIX))) to.send(text);
  }

  function join(ws: WebSocket, id: string, claim: Claim, voice: boolean) {
    ws.on('error', () => ws.terminate());
    const room = openRoom(id);
    if (!room) return ws.close(CLOSE.busy, 'relay busy');
    const seat = seatFor(room, claim);
    if (seat < 0) return ws.close(CLOSE.full, 'room full');
    room.seats[seat] = ws;
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
    ws.on('close', () => leave(id, room, seat, ws));
    ws.on('message', (data, isBinary) => {
      if (!isBinary) forward(room.seats[1 - seat], data.toString());
    });
    tell(ws, { t: 'seat', seat });
    if (voice) {
      talkers.add(ws);
      tell(ws, { t: 'ice', servers: iceServers(turn, id, now()) });
    }
    announce(room);
  }

  /** Ends day-old rooms and drops sockets that stopped answering pings. */
  function sweep() {
    for (const [id, room] of rooms) {
      if (now() - room.createdAt >= maxAgeMs) closeRoom(id, room);
    }
    for (const ws of wss.clients) {
      if (!alive.has(ws)) ws.terminate();
      alive.delete(ws);
      ws.ping();
    }
  }

  function health(_req: IncomingMessage, res: ServerResponse) {
    const data = {
      status: 'ok',
      service: 'kids-games-relay',
      version,
      commit: version.slice(0, 7),
      rooms: rooms.size,
      sockets: wss.clients.size,
      turn: turn !== null,
    };
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ success: true, data }));
  }

  const server = createServer((req, res) => {
    if (req.url === '/relay/health') return health(req, res);
    res.writeHead(404).end();
  });

  const refuse = (socket: Duplex, status: string) =>
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://relay');
    const id = ROOM_PATH.exec(url.pathname)?.[1];
    const seat = url.searchParams.get('seat') ?? '';
    const tab = url.searchParams.get('tab') ?? '';
    const claim = SEAT_PARAM.test(seat)
      ? { seat: Number(seat), tab: TAB_PARAM.test(tab) ? tab : '' }
      : null;
    const origin = req.headers.origin ?? '';
    if (!id) return refuse(socket, '404 Not Found');
    if (!origins.includes('*') && !origins.includes(origin)) return refuse(socket, '403 Forbidden');
    const voice = url.searchParams.get('voice') === '1';
    wss.handleUpgrade(req, socket, head, (ws) => join(ws, id, claim, voice));
  });

  const timer = setInterval(sweep, SWEEP_MS);
  server.on('close', () => clearInterval(timer));

  const close = () => {
    for (const ws of wss.clients) ws.terminate();
    return new Promise((resolve) => server.close(resolve));
  };
  return { server, sweep, close };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.RELAY_PORT ?? 3001);
  const host = process.env.RELAY_HOST ?? '127.0.0.1';
  const origins = (process.env.RELAY_ORIGINS ?? 'https://games.vreshch.com').split(',');
  const turn = turnFromEnv(process.env);
  const relay = createRelay({ origins, version: process.env.COMMIT_SHA, turn });
  relay.server.listen(port, host, () =>
    console.error(
      JSON.stringify({ level: 'info', msg: 'relay listening', host, port, origins, turn: !!turn })
    )
  );
  process.on('SIGTERM', () => void relay.close().then(() => process.exit(0)));
}
