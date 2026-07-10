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
4. Also run `db/migrations/002_addendum.sql` — adds UUID uniqueness, cascade deletes for
   `/removeplayer`, username caching for the dashboard, and hub channel settings.

## 3. Local Setup

```bash
npm install
cp .env.example .env
# fill in DISCORD_TOKEN, DISCORD_CLIENT_ID, DATABASE_URL, INTERNAL_SECRET in .env
npm run deploy-commands   # registers slash commands with Discord (global — can take up to 1hr to show up)
npm start                 # runs the bot
```

For instant command updates while testing, temporarily register to a single guild instead of
globally — edit `deploy-commands.js` to use `Routes.applicationGuildCommands(clientId, guildId)`.

`INTERNAL_SECRET` can be any random string — set the same value in the dashboard's env vars
(`BOT_INTERNAL_SECRET`) so it can ask the bot to resync embeds after dashboard-side edits.

## 4. First-Time Server Setup (run these in Discord, in order)

1. `/setchannel region:NA channel:#na-players` — repeat for every region you use.
   **Required before `/addplayer` will work** — the bot needs somewhere to post the embed.
2. `/sethub channel:#vht3-hub` — optional but recommended: a single auto-updating message
   showing all active VHT3, the leaderboard, fun stats, and a points chart. Refreshes after
   every fight and every 15 minutes automatically.
3. `/permissions creategroup name:Regulator+`
4. `/permissions addrole group:Regulator+ role:@Regulator`
5. `/permissions addrole group:Regulator+ role:@Administrator`
6. `/permissions addrole group:Regulator+ role:@Manager`
7. `/permissions grant group:Regulator+ command:addplayer` — repeat for `retireplayer`,
   `unretireplayer`, `vht3shop`, `update`. `removeplayer` is a permanent delete — consider a
   stricter group for it, or leave it Administrator-only (it always works for them regardless).
8. Same pattern for a `Mod` group → grant `logfight`, `editfight`, `removefight`

Until steps 7/8 are done for a given command, **nobody but server Administrators/owner can run it**
— this is intentional (fail-closed), not a bug. Made a mistake? `/permissions revoke`,
`/permissions removerole`, and `/permissions deletegroup` undo any of the above.

## 5. Deploying (Railway)

1. Push this folder to a GitHub repo.
2. Railway → New Project → Deploy from GitHub repo.
3. Add the env vars (`DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DATABASE_URL`, `INTERNAL_SECRET`) in
   Railway's Variables tab.
4. Railway auto-detects `npm start` from `package.json` — no extra config needed.
5. **Expose the internal API publicly** so the dashboard can reach it: in Railway, go to your
   service → Settings → Networking → Generate Domain. Copy that URL — it's your dashboard's
   `BOT_INTERNAL_URL`. Railway auto-injects `PORT`, which the bot's internal server already
   respects.
6. Run `npm run deploy-commands` once locally (or as a one-off Railway command) any time you
   add/change a command — it's not run automatically on every deploy.

## Notes / Known Gaps (by design, for now)

- No web dashboard yet — this is the bot only, per the spec doc's phased approach.
- `/permissions` and `/setchannel` are hardcoded to real Discord Administrator permission, not the
  custom group system — intentional, avoids a lockout scenario.
- Legacy sheet migration script isn't built yet — schema is ready for it (see spec §10).
