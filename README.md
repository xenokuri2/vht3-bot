# VHT3 Bot

Discord bot half of the system described in the spec doc. Handles fight logging,
shop redemptions, player embeds, and the custom permission-group system.
The web dashboard is a separate future project that will read/write the same database.

## 1. Discord App Setup

1. Go to https://discord.com/developers/applications → New Application.
2. Bot tab → Reset Token → copy it → this is `DISCORD_TOKEN`.
3. Bot tab → enable **Server Members Intent** (required — permission checks read member roles).
4. OAuth2 tab → General → copy **Client ID** → this is `DISCORD_CLIENT_ID`.
5. OAuth2 → URL Generator → scopes: `bot`, `applications.commands` → permissions: Send Messages,
   Embed Links, Manage Messages, Read Message History → use the generated URL to invite the bot.

## 2. Database Setup

1. Create a free Postgres project at https://supabase.com (or use any Postgres host).
2. Copy the connection string → this is `DATABASE_URL`.
3. Run `db/schema.sql` against it (Supabase: SQL Editor → paste → run).

## 3. Local Setup

```bash
npm install
cp .env.example .env
# fill in DISCORD_TOKEN, DISCORD_CLIENT_ID, DATABASE_URL in .env
npm run deploy-commands   # registers slash commands with Discord (global — can take up to 1hr to show up)
npm start                 # runs the bot
```

For instant command updates while testing, temporarily register to a single guild instead of
globally — edit `deploy-commands.js` to use `Routes.applicationGuildCommands(clientId, guildId)`.

## 4. First-Time Server Setup (run these in Discord, in order)

1. `/setchannel region:NA channel:#na-players` — repeat for every region you use.
   **Required before `/addplayer` will work** — the bot needs somewhere to post the embed.
2. `/permissions creategroup name:Regulator+`
3. `/permissions addrole group:Regulator+ role:@Regulator`
4. `/permissions addrole group:Regulator+ role:@Administrator`
5. `/permissions addrole group:Regulator+ role:@Manager`
6. `/permissions grant group:Regulator+ command:addplayer` — repeat for `retireplayer`,
   `unretireplayer`, `vht3shop`, `update`
7. Same pattern for a `Mod` group → grant `logfight`, `editfight`, `removefight`

Until step 6/7 are done for a given command, **nobody but server Administrators/owner can run it**
— this is intentional (fail-closed), not a bug.

## 5. Deploying (Railway)

1. Push this folder to a GitHub repo.
2. Railway → New Project → Deploy from GitHub repo.
3. Add the three env vars (`DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DATABASE_URL`) in Railway's
   Variables tab.
4. Railway auto-detects `npm start` from `package.json` — no extra config needed.
5. Run `npm run deploy-commands` once locally (or as a one-off Railway command) any time you
   add/change a command — it's not run automatically on every deploy.

## Notes / Known Gaps (by design, for now)

- No web dashboard yet — this is the bot only, per the spec doc's phased approach.
- `/permissions` and `/setchannel` are hardcoded to real Discord Administrator permission, not the
  custom group system — intentional, avoids a lockout scenario.
- Legacy sheet migration script isn't built yet — schema is ready for it (see spec §10).
