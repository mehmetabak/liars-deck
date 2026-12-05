<p align="left">
  <img src="./public/logo.svg" alt="Liar's Deck" width="72" />
</p>

# Liar's Deck

A browser-based 3D bluffing and Russian roulette card game built with Three.js, Vite, and serverless WebRTC multiplayer (PeerJS). Supports 1 to 4 players across desktop, iPad, and mobile browsers, filling open seats with bots.

Interface supports English and Turkish (auto-detected from browser language, switchable in the header, lobby, or settings).

## Gameplay

Each round has a target rank (`A`, `K`, or `Q`). Players take turns placing 1-4 cards face down, claiming they match the target (Jokers count as wild). The next player can either play cards, pass if their hand is empty, or call "Liar" on the last played cards.

- If the accused bluffed, they pull the trigger.
- If the accused told the truth, the challenger pulls the trigger.
- Matches can be configured with 1 or 2 lives and 1 to 6 live rounds in a 6-chamber cylinder.

### Modes

- **Classic**: 20-card deck (6 Aces, 6 Kings, 6 Queens, 2 Jokers), 5 cards per player, random round target.
- **Gambit**: 25-card deck (7 Aces, 7 Kings, 7 Queens, 4 Jokers), 6 cards per player, opening bid phase to pick the round target, plus one-shot tactical actions (Burn, Retract, Joker Shield/Pressure, and Safe Tokens).

## Running Locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Vite serves the app on `http://localhost:3000` (exposed on your LAN via `--host`).

### Scripts

- `npm run dev` — start local dev server
- `npm test` — run unit tests (`node --test`)
- `npm run build` — build static bundle into `dist/`
- `npm run preview` — preview the production build locally

## Configuration

No `.env` file is required to run or deploy the app. If `.env` is absent or empty, the entry passcode gate is disabled automatically and built-in STUN/TURN servers are used.

Copy `.env.example` to `.env` only if you want to override defaults:

| Variable | Purpose |
| --- | --- |
| `VITE_ACCESS_PASSCODE` | Optional entry gate passcode (leave unset/empty to disable the gate) |
| `VITE_METERED_TURN_URL` | Optional dynamic TURN credentials JSON endpoint (e.g. Metered.ca) |
| `VITE_TURN_URL` | Optional comma-separated static TURN URLs |
| `VITE_TURN_USERNAME` / `VITE_TURN_CREDENTIAL` | Credentials for `VITE_TURN_URL` |

### Multiplayer & NAT Traversal

Multiplayer uses a host-authoritative star topology over WebRTC DataChannels (`serialization: 'json'`) with PeerJS signaling (`0.peerjs.com`). Only the host holds the full game state; each peer receives a per-seat serialized view with opponent hands masked.

Default ICE configuration includes Google/Cloudflare STUN and PeerJS UDP/TCP TURN relays. For players behind strict carrier CGNAT (4G/5G) or locked-down firewalls, configure `VITE_METERED_TURN_URL` or paste a TURN API URL in the in-game Settings modal.

Because the app is purely static, `dist/` can be deployed directly to Vercel, Netlify, or any static host.

## Project Structure

```text
public/
  logo.svg                App icon and favicon
src/
  main.js                 App controller, lobby/staging flow, DOM bindings
  game/
    gameState.js          Authoritative Classic & Gambit game engine
    botAI.js              Personality-based bot decision logic
  network/
    p2pNetwork.js         PeerJS WebRTC host/client sync, heartbeat, reconnect
  three/
    gameScene.js          Three.js casino table, cards, mirrors, 3D revolvers
  audio/
    soundEngine.js        Procedural Web Audio sound effects
  auth/
    securityGate.js       Optional client-side entry passcode gate
  i18n/
    i18n.js               TR / EN localization and language switcher
  ui/
    icons.js              Inline SVG icon set
    avatars.js            Seat avatar renderer
  style/
    balatro-theme.css     Retro CRT theme & responsive HUD layout
tests/
  gameEngine.test.mjs     Classic & Gambit engine rules
  botAI.test.mjs          Bot turn decisions
  p2pNetwork.test.mjs     Room code parsing, ICE config, seat sync, reconnects
  i18nAndAuth.test.mjs    TR/EN key parity and env-less access gate behavior
  htmlIntegrity.test.mjs  DOM ID uniqueness, tag balance, and modal hierarchy
```

## License

MIT — see [LICENSE](LICENSE).
