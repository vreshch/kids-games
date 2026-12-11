# Alisa's Games

![Alisa's Games - little browser games built by a 5-year-old with a little help from Claude Code](public/banner.svg)

[![Play](https://img.shields.io/badge/%E2%96%B6%20play-games.vreshch.com-2dd4bf)](https://games.vreshch.com)
[![CI](https://github.com/vreshch/kids-games/actions/workflows/ci.yml/badge.svg)](https://github.com/vreshch/kids-games/actions/workflows/ci.yml)
[![Deploy](https://github.com/vreshch/kids-games/actions/workflows/deploy.yml/badge.svg)](https://github.com/vreshch/kids-games/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Built with Claude Code](https://img.shields.io/badge/built%20with-Claude%20Code-d97757)](https://claude.com/claude-code)

Little browser games for the phone, invented by **Alisa, age 5**, and built with a little help
from [Claude Code](https://claude.com/claude-code).

**▶ Play at [games.vreshch.com](https://games.vreshch.com)** - no install, no account, no ads.

## What is this?

A 5-year-old cannot type code - but she can draw, talk, and play. That turns out to be enough:

1. Alisa brings the requirements - usually a sketch drawn on paper.
2. She dictates what the game should do to Claude Code through the microphone.
3. Claude Code builds it; dad reviews the pull request and merges.
4. Alisa plays it on the phone and dictates changes. Repeat until it is fun.

Every game on the site went through that loop. The result is a real production website:
tested, deployed automatically, and open source - this repository is the whole thing.

## The games

|                                      [Scary Smile](https://games.vreshch.com/scary-smile)                                      |                                   [Perot](https://games.vreshch.com/perot)                                   |                                    [Spranki](https://games.vreshch.com/spranki)                                    |                                    [Frankie](https://games.vreshch.com/frankie)                                    |                                       [Crystal Rooms](https://games.vreshch.com/crystal-rooms)                                       |                                       [Wiggle Snakes](https://games.vreshch.com/wiggle-snakes)                                       |                                        [Secret Pet Land](https://games.vreshch.com/secret-pet-land)                                        |                                     [Tanky Town](https://games.vreshch.com/tanky-town)                                      |                                     [Yummy Plan](https://games.vreshch.com/yummy-plan)                                      |                                        [Daddy Dollhouse](https://games.vreshch.com/daddy-dollhouse)                                        |                                        [Color by Numbers](https://games.vreshch.com/color-by-numbers)                                         |
| :----------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------: |
| [<img src="docs/screenshots/scary-smile.png" width="180" alt="Scary Smile screenshot">](https://games.vreshch.com/scary-smile) | [<img src="docs/screenshots/perot.png" width="180" alt="Perot screenshot">](https://games.vreshch.com/perot) | [<img src="docs/screenshots/spranki.png" width="180" alt="Spranki screenshot">](https://games.vreshch.com/spranki) | [<img src="docs/screenshots/frankie.png" width="180" alt="Frankie screenshot">](https://games.vreshch.com/frankie) | [<img src="docs/screenshots/crystal-rooms.png" width="180" alt="Crystal Rooms screenshot">](https://games.vreshch.com/crystal-rooms) | [<img src="docs/screenshots/wiggle-snakes.png" width="180" alt="Wiggle Snakes screenshot">](https://games.vreshch.com/wiggle-snakes) | [<img src="docs/screenshots/secret-pet-land.png" width="180" alt="Secret Pet Land screenshot">](https://games.vreshch.com/secret-pet-land) | [<img src="docs/screenshots/tanky-town.png" width="180" alt="Tanky Town screenshot">](https://games.vreshch.com/tanky-town) | [<img src="docs/screenshots/yummy-plan.png" width="180" alt="Yummy Plan screenshot">](https://games.vreshch.com/yummy-plan) | [<img src="docs/screenshots/daddy-dollhouse.png" width="180" alt="Daddy Dollhouse screenshot">](https://games.vreshch.com/daddy-dollhouse) | [<img src="docs/screenshots/color-by-numbers.png" width="180" alt="Color by Numbers screenshot">](https://games.vreshch.com/color-by-numbers) |
|                                     Tap the smile through 7 stages until it is a monster.                                      |                        Tap the parrot, say something; it squawks it back pitched up.                         |                               Beat toy - tap characters, each adds a looping voice.                                |                                Feed the singers fruit and hear what they turn into.                                |                                 3D crystal caves - walk, collect letter keys, spell a word out loud.                                 |                      Snake arena - eat dots, gobble smaller snakes, tap super; alone or with a friend by link.                       |                                    Dress-up kid explores a farm, pond and forest to find 7 hidden pets.                                    |                       Guard the cake from grumpy tanks on 25 levels, alone or with a friend by link.                        |                          Tap the plan, fill the bowl, bake at the right moment; one secret recipe.                          |                   Send daddy, the girl, the baby and the cat around a 2-floor house; ride the elevator, find 3 secrets.                    |                              Paint squares by number, drop a paint bomb, or draw your own picture and paint it.                               |

**Privacy:** Perot uses the microphone, but no audio ever leaves the device - the clip is
played back locally and thrown away. Nothing is recorded, uploaded, or stored.

## For developers

Next.js (App Router) + React + TypeScript strict + Tailwind CSS v4. The 3D game uses
three.js via react-three-fiber; all sound is WebAudio-synthesized (no audio assets) and the
letters are spoken with the Web Speech API. Unit tests are Vitest, the browser smoke is
Playwright, both run in CI.

```bash
npm install
npm run dev      # http://localhost:3000
npm run verify   # type-check + lint + format check + unit tests + build
npm run test:e2e # Playwright smoke against a prod build
```

### Add a game

Drop a component in `src/components/`, a page in `src/app/<slug>/`, and an entry in
`src/lib/games.ts` - the home grid, sitemap, and page metadata pick it up.

### Deploy

Push to `master`. CI builds `ghcr.io/vreshch/kids-games`, deploys the `kids-games` Swarm stack
behind Traefik, then fails the run unless `https://games.vreshch.com/health` and
`/relay/health` report the deployed commit. Never deploy by hand.

The stack has two services from the one image: `web` (the site) and `relay` (`relay/relay.ts`,
`npm run relay` locally), and `turn` (coturn, see [TURN](#turn)). The relay passes messages between the two players of a room at
`wss://games.vreshch.com/relay/<room>`. Rooms live in memory only and end after one day, so a
deploy ends the games in progress.

Tanky Town and Wiggle Snakes use it for "Play together": the first player's browser runs the
game and sends it to the friend about 30 times a second; the friend sends back only its input
(Tanky Town: pad and fire; Wiggle Snakes: steering, boost, super and the part of the arena it
sees, so the host sends only that part). To try it locally, run `RELAY_ORIGINS='*' npm run relay`
beside `npm run dev`.

The two players can also talk: WebRTC audio, peer to peer over UDP, with the call set up
through the same relay room (`rtc` messages; the games never see them). The relay sends each
player the ICE servers on join. With `TURN_URLS` (comma list, e.g.
`turn:turn.vreshch.com:3478?transport=udp`) and `TURN_SECRET` set, it mints coturn
`use-auth-secret` credentials for one day; without them the list is empty (same network only).

### TURN

Two phones on different mobile networks seldom reach each other directly, so the stack runs a
third service, `turn` ([coturn](https://github.com/coturn/coturn)), at `turn.vreshch.com`:

- **Ports:** UDP 3478 (STUN and TURN) and UDP 49160-49200 (relay, about 10 calls). UDP only: no
  TCP, no TLS. Not behind Traefik.
- **Network:** the `host` network, so coturn binds and relays on the public IP itself (no NAT).
  The deploy workflow reads that IP from the `turn.vreshch.com` A record.
- **Credentials:** the repo secret `TURN_SECRET` goes, at deploy time, to
  `/opt/kids-games/turn.env` on the server, which only `relay` and `turn` read. The relay signs
  `<unix expiry>:<room>` with it (HMAC-SHA1, base64) and sends that to each voice player; coturn
  checks the signature with the same secret. No user list, nothing to rotate but the secret.
  Keep the secret hex or alphanumeric: the coturn image entrypoint shell-expands its arguments.
- **Peers:** coturn refuses to relay to private, loopback, link-local and CGNAT addresses and to
  the server's own IP, so nobody can reach the server's own ports through it. Limit: two players
  who can both only use relay candidates get no audio (relay to relay on one server is refused).
  A relay to a friend's direct (srflx or prflx) address works.
- **Checks:** the deploy fails unless `/relay/health` reports `"turn": true` and
  `turn.vreshch.com:3478` answers a STUN request over UDP.
- **Remove:** delete the service from `docker-compose.yml`; the deploy runs with `--prune`, so the
  next deploy stops it. Voice then works on the same network only.
- **Local test:** run coturn in Docker with the flags from `docker-compose.yml` on an IP that is
  not the browser's (drop the `denied-peer-ip` range of your LAN IP), then
  `E2E_TURN_URLS='turn:<coturn IP>:3478?transport=udp' E2E_TURN_SECRET=<secret> npm run test:e2e`
  adds `e2e/turn.spec.ts`: a call where one player is forced through TURN.

Repo secrets: `SERVER_HOST`, `SSH_PRIVATE_KEY` (environment `production`), `TURN_SECRET`.

## License

[MIT](LICENSE)
