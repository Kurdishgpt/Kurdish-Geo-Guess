# Guess Kurdistan — Discord Bot

A Discord bot game where players guess which famous Kurdistan city/location is shown in a photo. Inspired by "Guess the Country" — but focused entirely on the Kurdistan Region of Iraq.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API + Discord bot (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Discord: discord.js v14
- Bot pattern: In-memory game sessions per channel

## Where things live

- `artifacts/api-server/src/bot/bot.ts` — Discord client, slash command + button handlers
- `artifacts/api-server/src/bot/game.ts` — GameSession state machine, embed builders, round logic
- `artifacts/api-server/src/bot/locations.ts` — Kurdistan locations database (city, image URL, aliases, fun facts)
- `artifacts/api-server/src/index.ts` — HTTP server + bot startup

## How to Invite the Bot

1. Go to https://discord.com/developers/applications → your application
2. Go to **OAuth2 → URL Generator**
3. Scopes: `bot` + `applications.commands`
4. Bot Permissions: `Send Messages`, `Embed Links`, `Attach Files`, `Read Message History`, `Use External Emojis`
5. Copy the generated URL and open it to add the bot to your server

## Game Commands

- `/guesskurdistan` — Start a new game in the current channel

## Game Flow

1. `/guesskurdistan` → lobby embed with Join/Leave/Start buttons
2. Players click **Join the game** (60s window, or host clicks Start now)
3. 10 rounds: each shows a Kurdistan location image + 4 city choices as buttons
4. Faster correct answers = more points (max 1000, min 150)
5. Final leaderboard shows winner 🏆

## Adding More Locations

Edit `artifacts/api-server/src/bot/locations.ts` — add entries to the `LOCATIONS` array. Each needs: `city`, `aliases[]`, `locationName`, `imageUrl`, `description`, `funFact`, `difficulty`.

## Required Secrets

- `DISCORD_BOT_TOKEN` — bot token from Discord Developer Portal
- `DISCORD_CLIENT_ID` — application ID from Discord Developer Portal

## User preferences

_Populate as you build._
