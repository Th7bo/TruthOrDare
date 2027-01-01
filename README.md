# Truth or Dare

Truth or dare for one phone or online rooms. Next.js, React, TypeScript and Tailwind CSS.

- **One phone:** add names, pass it around. The game is saved in the browser.
- **Online rooms:** four-letter code, link or QR. Everyone sees the same card live, and a refresh or a locked phone gets you back in your seat.
- **300+ cards in every pack**, whether you play in one room or on a call. No repeats until a pile runs out.
- **Spicy cards** (flirty, and a separate 18+ pack) are off by default. In a room, every player has to confirm they are 18 or older. Skipping one is always free.
- **Options:** packs, spice amount, same room or on a call, turn order, skips and forfeits, dare timer, play to a score, chaos cards, "no hiding", and your own cards.

## Run it

Needs Node 22.18 or newer.

```sh
npm install
npm run dev        # http://localhost:3000
npm test           # rules, card counts and room server
npm run typecheck && npm run lint
npm run build && npm start
```

## Deploy on Dokploy

1. Create an **Application** and pick this repository as the source.
2. Set **Build Type** to **Dockerfile** (path `Dockerfile`).
3. Under **Domains**, add your domain with container port **3000** and turn on HTTPS. WebSockets use the same port and need no extra setup.
4. Deploy. `GET /healthz` answers `ok`, and the image has a health check built in.

No environment variables or database are needed. `PORT` changes the port if you want another one.

**Keep it at one replica.** Rooms live in memory, so a second replica would split players up, and a redeploy ends running online games. One-phone games are not affected.

## Where things are

| Path | What |
| --- | --- |
| `src/lib/cards/` | Card text, one card per line |
| `src/lib/engine.ts` | The rules, shared by the browser and the server |
| `server/` | Starts Next.js and the room WebSocket in one process |
| `src/components/` | The interface |

To add cards, add lines to a file in `src/lib/cards/`. `@` at the start means "same room only", `#` means "on a call only", and `{p}` becomes another player's name.

Fonts: Jersey 10 and Nunito, both under the SIL Open Font License.
