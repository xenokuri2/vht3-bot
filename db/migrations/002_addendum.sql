-- Run this in Supabase SQL Editor AFTER db/schema.sql — safe on an existing database, adds to it.

-- 1. Prevent two Discord accounts sharing one Minecraft UUID.
-- (A player having two UUIDs isn't possible since discord_id is already the primary key —
--  one row per Discord account, one uuid column per row.)
ALTER TABLE players ADD CONSTRAINT players_uuid_unique UNIQUE (uuid);

-- 2. Deleting a player now cleans up their fights/purchases automatically (for /removeplayer).
ALTER TABLE fights DROP CONSTRAINT fights_vht3_discord_id_fkey;
ALTER TABLE fights ADD CONSTRAINT fights_vht3_discord_id_fkey
  FOREIGN KEY (vht3_discord_id) REFERENCES players(discord_id) ON DELETE CASCADE;

ALTER TABLE purchases DROP CONSTRAINT purchases_discord_id_fkey;
ALTER TABLE purchases ADD CONSTRAINT purchases_discord_id_fkey
  FOREIGN KEY (discord_id) REFERENCES players(discord_id) ON DELETE CASCADE;

-- 3. Cache usernames alongside role IDs, so the dashboard can show "name (id)" pickers
--    instead of asking staff to paste raw Discord IDs.
ALTER TABLE member_role_cache ADD COLUMN discord_username TEXT;

-- 4. Settings for the new auto-updating "hub" overview channel (all active VHT3 + leaderboard + stats).
ALTER TABLE guild_settings ADD COLUMN hub_channel_id TEXT;
ALTER TABLE guild_settings ADD COLUMN hub_message_id TEXT;
