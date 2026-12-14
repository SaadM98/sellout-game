# Sellout

The party game that puts a price on your friends. One big screen, everyone else on their phone.

## How a round works

Before starting, players dress their piggy on their phone, and the host picks prompt packs: Classic, Work, Couples, Bachelorette, Family or After Dark 18+. Phones can throw tomatoes and coins at the big screen, the last round scores double, and everyone gets a card to save or share at the end. The big screen plays quiet music with its own on/off button.

The writer has one minute. At zero the phone sends whatever was typed; with nothing usable, the game picks a victim and a dare. A locked-in price cannot be changed.

The first game in a room opens with a short how-to-play on the big screen. Press **Esc** or **Skip** to jump past it.

1. It is one player's turn to write. They choose who goes **on the block**, from the people who have not been there yet.
2. They write a dare (or tap **Make one for me**).
3. The player on the block secretly names the least they would take to do it. Everyone else guesses that number.
4. Closest guess scores 100. An exact guess scores 150.
5. After everyone has had a turn, the highest score wins.

2 to 10 players; 3 or more is more fun. Clean and 18+ decks are chosen in the lobby.

## Put it online (one time)

1. In Vercel, import this repo. It deploys from `main`.
2. Create a free [Supabase](https://supabase.com) project, ideally in an East US region.
3. In Supabase, open **SQL Editor**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**.
4. In Supabase, open **Project Settings > API Keys** and copy the **secret** key. Copy the project URL too.
5. In Vercel, open **Settings > Environment Variables** and add `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.
6. Open **Deployments** and **Redeploy** the latest one.
7. Open your site on the laptop, press **Host a game**, and have friends scan the QR code.

Without the database the site loads but cannot create a room.
Supabase pauses free projects after about a week without use; restore it from the dashboard before a party.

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
