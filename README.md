# Sellout

The party game that puts a price on your friends. One big screen, everyone else on their phone.

## How a round works

1. One player is **on the block**.
2. Another player writes a dare (or taps **Make one for me**).
3. The player on the block secretly names the least they would take to do it. Everyone else guesses that number.
4. Closest guess scores 100. An exact guess scores 150.
5. After everyone has had a turn, the highest score wins.

2 to 10 players; 3 or more is more fun. Clean and 18+ decks are chosen in the lobby.

## Put it online (one time)

1. In Vercel, import this repo. It deploys from `main`.
2. In the Vercel project, open **Storage**, create an **Upstash for Redis** database (free plan) and connect it to the project.
3. Open **Deployments** and **Redeploy** the latest one, so it picks up the database keys.
4. Open your site on the laptop, press **Host a game**, and have friends scan the QR code.

Without step 2 the site loads but cannot create a room.

## Run it on your computer

```bash
npm install
npm run dev
```

No database is needed locally: rooms are kept in memory and vanish when you stop the server.
Phones cannot scan a `localhost` link, so use the Vercel site to play with friends.

## Checks

```bash
npm test
npm run typecheck
npm run build
```

## Where things are

| Path | What it holds |
|---|---|
| `lib/game/engine.ts` | All game rules |
| `lib/game/prompts.ts` | The dare decks: add your own here |
| `lib/server/` | Room storage and API logic |
| `app/host/`, `components/host/` | The big screen |
| `app/play/`, `components/play/` | The phones |

Rooms expire after 6 hours of no activity. Nothing else is stored.
