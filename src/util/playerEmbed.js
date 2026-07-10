import { EmbedBuilder } from 'discord.js';
import { query } from '../db/pool.js';

async function getPlayerStats(discordId) {
  const { rows } = await query(
    `SELECT
       p.*,
       COUNT(f.fight_id)::int AS total_fights,
       COUNT(f.fight_id) FILTER (WHERE f.points > 0)::int AS total_wins,
       COUNT(f.fight_id) FILTER (WHERE f.points = 0)::int AS total_losses,
       COALESCE(SUM(f.points), 0)::int AS total_points_earned,
       COALESCE((SELECT SUM(points_spent) FROM purchases WHERE discord_id = p.discord_id), 0)::int AS total_points_spent
     FROM players p
     LEFT JOIN fights f ON f.vht3_discord_id = p.discord_id
     WHERE p.discord_id = $1
     GROUP BY p.discord_id`,
    [discordId]
  );
  return rows[0] || null;
}

export function buildPlayerEmbed(stats) {
  const winRate = stats.total_fights > 0
    ? ((stats.total_wins / stats.total_fights) * 100).toFixed(1) + '%'
    : 'N/A';
  const pointsLeft = stats.total_points_earned - stats.total_points_spent;

  return new EmbedBuilder()
    .setTitle(stats.ign)
    .setColor(stats.status === 'retired' ? 0x808080 : 0x2ecc71)
    .addFields(
      { name: 'Discord', value: `<@${stats.discord_id}>`, inline: true },
      { name: 'Region', value: stats.region, inline: true },
      { name: 'Status', value: stats.status, inline: true },
      { name: 'Fights', value: `${stats.total_fights}`, inline: true },
      { name: 'W / L', value: `${stats.total_wins} / ${stats.total_losses}`, inline: true },
      { name: 'Win Rate', value: winRate, inline: true },
      { name: 'Points Earned', value: `${stats.total_points_earned}`, inline: true },
      { name: 'Points Spent', value: `${stats.total_points_spent}`, inline: true },
      { name: 'Points Left', value: `${pointsLeft}`, inline: true }
    )
    .setFooter({ text: `ID: ${stats.discord_id}` })
    .setTimestamp();
}

/**
 * Creates or edits a player's embed message to match current DB state.
 * Used by /addplayer, /logfight, /vht3shop, /retireplayer, /unretireplayer, /update.
 */
export async function resyncPlayerEmbed(client, discordId) {
  const stats = await getPlayerStats(discordId);
  if (!stats) throw new Error('Player not found.');

  const guild = await client.guilds.fetch(
    (await query('SELECT guild_id FROM players WHERE discord_id = $1', [discordId])).rows[0].guild_id
  );

  const settings = await query(
    'SELECT region_channel_ids FROM guild_settings WHERE guild_id = $1',
    [guild.id]
  );
  const regionChannelId = settings.rows[0]?.region_channel_ids?.[stats.region];
  if (!regionChannelId) {
    throw new Error(`No channel configured for region ${stats.region}. Set it up first.`);
  }

  const channel = await guild.channels.fetch(regionChannelId);
  const embed = buildPlayerEmbed(stats);

  if (stats.embed_message_id) {
    try {
      const msg = await channel.messages.fetch(stats.embed_message_id);
      await msg.edit({ embeds: [embed] });
      return msg.id;
    } catch {
      // message was deleted externally, fall through to re-create
    }
  }

  const msg = await channel.send({ embeds: [embed] });
  await query(
    'UPDATE players SET embed_message_id = $1, embed_channel_id = $2 WHERE discord_id = $3',
    [msg.id, channel.id, discordId]
  );
  return msg.id;
}

export async function removePlayerEmbed(client, discordId) {
  const { rows } = await query(
    'SELECT embed_message_id, embed_channel_id, guild_id FROM players WHERE discord_id = $1',
    [discordId]
  );
  const row = rows[0];
  if (!row?.embed_message_id) return;

  try {
    const guild = await client.guilds.fetch(row.guild_id);
    const channel = await guild.channels.fetch(row.embed_channel_id);
    const msg = await channel.messages.fetch(row.embed_message_id);
    await msg.delete();
  } catch {
    // already gone, ignore
  }
}

/** Best-effort hub refresh — silently does nothing if no hub channel is configured yet. */
export async function tryResyncHub(client, guildId) {
  try {
    const { resyncHub } = await import('./hubEmbed.js');
    await resyncHub(client, guildId);
  } catch {
    // no hub configured, or a transient error — not worth failing the calling command over
  }
}
