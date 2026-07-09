-- VHT3 System schema
-- Run once against your Postgres/Supabase database.

CREATE TYPE region_enum AS ENUM ('NA', 'SA', 'EU', 'ME', 'AS', 'OC');
CREATE TYPE player_status_enum AS ENUM ('active', 'retired');

CREATE TABLE players (
  discord_id       TEXT PRIMARY KEY,
  discord_name     TEXT NOT NULL,
  ign              TEXT NOT NULL,
  uuid             TEXT,
  region           region_enum NOT NULL,
  status           player_status_enum NOT NULL DEFAULT 'active',
  embed_message_id TEXT,
  embed_channel_id TEXT,
  guild_id         TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE fights (
  fight_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vht3_discord_id  TEXT NOT NULL REFERENCES players(discord_id),
  guild_id         TEXT NOT NULL,
  message_link     TEXT NOT NULL,
  testee_rounds    INT NOT NULL CHECK (testee_rounds BETWEEN 0 AND 4),
  vht3_rounds      INT NOT NULL DEFAULT 4 CHECK (vht3_rounds BETWEEN 0 AND 4),
  points           INT NOT NULL,
  logged_by        TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE purchases (
  purchase_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discord_id       TEXT NOT NULL REFERENCES players(discord_id),
  guild_id         TEXT NOT NULL,
  item             TEXT NOT NULL,
  quantity         INT NOT NULL DEFAULT 1,
  points_spent     INT NOT NULL,
  redeemed_by      TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE groups (
  group_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id         TEXT NOT NULL,
  group_name       TEXT NOT NULL,
  UNIQUE (guild_id, group_name)
);

CREATE TABLE group_roles (
  group_id         UUID NOT NULL REFERENCES groups(group_id) ON DELETE CASCADE,
  role_id          TEXT NOT NULL,
  PRIMARY KEY (group_id, role_id)
);

CREATE TABLE group_permissions (
  group_id         UUID NOT NULL REFERENCES groups(group_id) ON DELETE CASCADE,
  command_name     TEXT NOT NULL,
  PRIMARY KEY (group_id, command_name)
);

CREATE TABLE guild_settings (
  guild_id             TEXT PRIMARY KEY,
  overview_channel_id  TEXT,
  overview_message_id  TEXT,
  region_channel_ids   JSONB NOT NULL DEFAULT '{}'::jsonb -- {"NA": "channelId", "EU": "channelId", ...}
);

-- Cache of member -> role IDs, kept fresh by the bot, read by the future dashboard
-- since Discord OAuth login alone doesn't expose a user's guild roles.
CREATE TABLE member_role_cache (
  guild_id    TEXT NOT NULL,
  discord_id  TEXT NOT NULL,
  role_ids    JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_admin    BOOLEAN NOT NULL DEFAULT false, -- Discord Administrator permission or guild owner
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, discord_id)
);

CREATE INDEX idx_fights_player ON fights (vht3_discord_id);
CREATE INDEX idx_purchases_player ON purchases (discord_id);
CREATE INDEX idx_players_guild_region ON players (guild_id, region);
