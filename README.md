# We the Werewolves

**[Play it](https://oe2000.github.io/we-the-werewolves/)**

A social deduction game for 5–16 players in the browser. Twenty-six roles across three teams,
three phases to a round, and a private letter economy. One player opens a table and reads out a
five-character code; everyone else joins from their phone.

No backend, no accounts, no hosting bill. The whole thing is a static site, and the host's
browser is the game server.

## Playing

1. The host presses **Open a table** and reads out the lobby code.
2. Everyone else types the code and their name.
3. The host bans whatever roles they don't want, sets how many wolves and neutrals to deal, and
   presses **Deal the cards**.
4. Each player turns their own card over, then the rounds begin.

Every round runs the same three phases:

| Phase | What happens |
| --- | --- |
| **Daytime** | Open discussion in the square, then a vote. Most votes hangs; a tie hangs nobody. There is no vote on the first day. |
| **Afternoon** | Everyone privately picks who to target with their ability. |
| **Nighttime** | Abilities resolve all at once and the record fills in. |

Phases end on a timer the host sets, or early once every living player has locked in.

**Letters.** You start with three and draw one a round, capped at three. A letter is a private
message to one player, signed with your name. The Lovers write to each other for free; the
Fraudster starts with six and draws two; the Queen's letters compel a paid reply; the Spy reads
someone else's post.

All twenty-six roles and their exact mechanics are in [RULES.md](RULES.md).

## Running it locally

```
npm install
npm run dev
```

Then open the printed URL. To test on your phone over the same wifi, use the Network address
Vite prints.

**Playing a whole table on your own:** append `?hotseat=9` to the URL. That runs nine seats in
one tab over an in-memory transport, with a bar across the top to switch between players. It is
the fastest way to walk a scenario through, and it exercises exactly the same host loop as a
real game.

**Checking the connection:** append `?netcheck=1`. That opens a real table and dials it from a
second connection in the same page, so it exercises the whole relay path — reaching a broker,
claiming a code, agreeing a key, and getting an encrypted view back. It works on the
deployed site too, so it is the first thing to try when someone says they cannot join. If it
fails, something is blocking outbound WSS on 443.

```
npm test        # 97 engine, host-loop and crypto tests
npm run build   # production bundle
```

The test suite covers the rules and the host loop over an in-memory transport. It deliberately
does not mock the network — `?netcheck=1` is how that part gets verified, against a real broker.

## Deploying

Every push to `main` runs the tests, builds, and force-pushes the result to a `gh-pages` branch.
That branch holds build output only and is rewritten on every deploy — don't commit to it.

Assets are built with relative paths (`base: './'`), so one build runs from the root of a domain,
a Pages project sub-path, a CDN proxy, or a folder on disk, with nothing to configure per host.

### Setting it up on a fork

Two settings, once, both of which only a repo admin can change:

- **Settings → Pages** — **Source** to **Deploy from a branch**, then `gh-pages` and `/ (root)`.
- **Settings → Actions → General → Workflow permissions** — **Read and write**, or the publish
  step fails with a 403. New repos default to read-only.

The first of those cannot be automated, so don't try. A workflow's `GITHUB_TOKEN` cannot create a
Pages site: `actions/configure-pages` reads an existing configuration but cannot bring one into
being, and `enablement: true` needs admin rights the token does not have. Pushing a `gh-pages`
branch does not switch Pages on either — that behaviour was retired.

### Serving it without any settings at all

Because the bundle is base-independent, githack will serve it off the branch, free and with no
account — useful for a fork, a review build, or a branch you don't want published:

```
git ls-remote origin gh-pages          # take the sha
https://rawcdn.githack.com/oe2000/we-the-werewolves/<sha>/index.html
```

Pin it to a commit as above. The branch-ref form,
`https://raw.githack.com/oe2000/we-the-werewolves/gh-pages/index.html`, updates itself but can
keep serving the previous build well past its `max-age`, which 404s the assets whenever their
hashes changed.

It is a courtesy service on someone else's bandwidth, meant for development rather than a
permanent home.

## How it works

The host's browser holds the only complete `GameState`. Players reach it through a free public
MQTT broker over WSS on 443, which relays every message; the lobby code names the topic. Clients
never receive the real state, only the output of `redactForPlayer(state, you)`, so another
player's role, letters and pending choices are not on your machine to inspect. Every command is
validated on the host against the current phase and the sender's role.

**The broker is world-readable, so nothing readable goes on it.** Each client does an ECDH
exchange with the host and gets its own AES-GCM key, and only ciphertext is published. The lobby
code is mixed into key derivation, so a key agreed for one table is useless at another. The host
and every player see the same four-character safety number: if someone sees different characters,
they are talking to a different host. That is the check against the one real weakness here —
somebody who knows your code could try to impersonate the table.

### Why not WebRTC

It was WebRTC, and it did not work. PeerJS's default ICE configuration points at
`eu-0.turn.peerjs.com` and `us-0.turn.peerjs.com`, and **neither host resolves in DNS any more**,
so there was no relay candidate: two players connected only when their NATs happened to allow a
direct path. Its signalling broker was not reachable for every player either, so some could not
even open a table. The free no-account TURN replacements are gone too —
`openrelay.metered.ca` now resolves to `192.0.2.1`, the IANA documentation address.

A relay costs a hop, which is nothing in a game with twenty-second phases, and it works wherever
an HTTPS request works. Two independent brokers are tried in order, and a joiner asks each of
them in turn until a host answers — a host on one broker and a guest on the other would otherwise
never meet.

Nothing depends on MQTT retained messages: EMQX's public broker silently discards them, which
broke the first version of the handshake. Discovery is a live request/response, and the host
publishes a heartbeat so players learn the table is gone even if a will never fires.

The cost of that simplicity: **if the host closes their tab, the table closes with it.** A
player who refreshes or drops gets their seat back automatically, because the browser keeps a
secret in `localStorage`.

```
src/
  game/              the rules, with no idea the network exists
    types.ts         GameState, Player, and the 26 RoleIds
    roles.ts         the role registry — the single source of truth
    setup.ts         ban validation, team sizing, dealing, pairing the Lovers
    engine.ts        commands and the phase machine
    resolve/order.ts the night pipeline, in a fixed order
    resolve/effects.ts  kills and the mitigation chain
    letters.ts       the letter economy
    win.ts           win conditions, including the Fiend's trump
    view.ts          redactForPlayer — the privacy boundary
    rng.ts           seeded, so a night is reproducible
  net/
    transport.ts     the Transport interface, plus the in-memory pair
    relay.ts         the MQTT implementation
    crypto.ts        per-client encryption, because the broker is public
    host.ts          the authoritative server
    client.ts        a spoke
  ui/                React, one environment with three lights
  dev/Hotseat.tsx    every seat in one tab
```

`game/` is pure and synchronous and has no imports from `net/` or `ui/`. That is what makes the
test suite worth reading: each non-obvious interaction between two roles is one test, built from
a table of exactly the roles it needs.

### Swapping the transport

Everything network-shaped sits behind `HostTransport` and `ClientTransport` in
`src/net/transport.ts`. That is what made replacing WebRTC with the relay a new file rather than
a rewrite: the engine and the UI never knew. If the host-closes-the-tab limitation becomes annoying, a Cloudflare
Durable Object or a small WebSocket server can be dropped in behind those two interfaces without
the engine or the UI noticing.

### Adding a role

1. Add the id to `RoleId` in `src/game/types.ts`.
2. Add an entry to `ROLES` in `src/game/roles.ts` — team, whether it is Royal, whether it may
   repeat, how many targets it takes at night, what it knows at the start, and the card text.
3. Hook it into the right step of `src/game/resolve/order.ts`. The pipeline's eight steps are
   commented; put information-gathering in step 7 and anything that kills in step 4, so it goes
   through the mitigation chain like every other kill.
4. Write the test for whatever makes it interesting.

If it needs a charge, add it to `INITIAL_CHARGES`. If it needs a new kind of UI, the only two
that do today are the Magician (a role guess) and the Maniac (a chain of them).
