# Party Cards

Four party games for one phone or online rooms. Next.js, React, TypeScript and Tailwind CSS.

| Game | How it works |
| --- | --- |
| Truth or Dare | Take turns. Skips, forfeits, dare timer, chaos cards. |
| Most Likely To | Everyone votes for a player. Ends with a list of what each player was picked for. |
| Never Have I Ever | Confess and lose a life. Last one standing wins. |
| Would You Rather | Everyone picks a side. The odd ones out score. |

- **One phone:** add names, pass it around or tap in what the group said. The game is saved in the browser.
- **Online rooms:** four-letter code, link or QR. Votes stay secret until everyone has voted. A refresh or a locked phone gets you back in your seat, and the host can switch games without anyone rejoining.
- **300+ cards** in every Truth or Dare pack, and at every spice level of the other games. No repeats until a pile runs out.
- **Spicy cards** (flirty, and a separate 18+ level) are off by default. In a room, every player has to confirm they are 18 or older. Passing or skipping one is always free.
- **Your own cards** work in every game.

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
| `src/lib/engine.ts` | Truth or Dare rules |
| `src/lib/vote.ts` | Rules for the three voting games |
| `src/lib/games.ts` | Picks the right rules; used by the browser and the server |
| `src/lib/packs.ts` | Names and descriptions of games and packs |
| `server/` | Starts Next.js and the room WebSocket in one process |
| `src/components/` | The interface |

To add cards, add lines to a file in `src/lib/cards/`. Would You Rather lines are `option A | option B`. In Truth or Dare, `@` at the start means "same room only", `#` means "on a call only", and `{p}` becomes another player's name.

Fonts: Jersey 10 and Nunito, both under the SIL Open Font License.
