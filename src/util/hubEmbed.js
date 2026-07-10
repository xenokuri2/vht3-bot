import { EmbedBuilder } from 'discord.js';
import { query } from '../db/pool.js';

/** Builds a QuickChart.io URL for a bar chart image — no local rendering deps needed. */
function buildChartUrl(labels, data) {
  const chartConfig = {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Points', data, backgroundColor: '#5865F2' }]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } }
    }
  };
  return `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify(chartConfig))}&width=600&height=300&backgroundColor=%232b2d31`;
}

async function getHubData(guildId) {
  const active = await query(
    `SELECT p.ign, p.region,
       COALESCE(SUM(f.points), 0)::int - COALESCE((SELECT SUM(points_spent) FROM purchases WHERE discord_id = p.discord_id), 0)::int AS points_left
     FROM players p
     LEFT JOIN fights f ON f.vht3_discord_id = p.discord_id
     WHERE p.guild_id = $1 AND p.status = 'active'
     GROUP BY p.discord_id
     ORDER BY p.region, p.ign`,
    [guildId]
  );

  const top10 = [...active.rows].sort((a, b) => b.points_left - a.points_left).slice(0, 10);

  const stats = await query(
    `SELECT
       COUNT(f.fight_id)::int AS total_fights,
       COALESCE(SUM(f.points), 0)::int AS total_points,
       COALESCE(AVG(f.points), 0)::float AS avg_points_per_fight
     FROM fights f
     JOIN players p ON p.discord_id = f.vht3_discord_id
     WHERE p.guild_id = $1`,
    [guildId]
  );

  const mostActive = await query(
    `SELECT p.ign, COUNT(f.fight_id)::int AS fight_count
     FROM players p JOIN fights f ON f.vht3_discord_id = p.discord_id
     WHERE p.guild_id = $1 AND p.status = 'active'
     GROUP BY p.discord_id ORDER BY fight_count DESC LIMIT 1`,
    [guildId]
  );

  return { active: active.rows, top10, stats: stats.rows[0], mostActive: mostActive.rows[0] };
}

export function buildHubEmbed(data) {
  const { active, top10, stats, mostActive } = data;

  const activeList = active.length > 0
    ? active.map(p => `${p.ign} (${p.region})`).join(', ')
    : 'No active VHT3 yet.';

  const leaderboardText = top10.length > 0
    ? top10.map((p, i) => `**${i + 1}.** ${p.ign} — ${p.points_left} pts`).join('\n')
    : 'No points yet.';

  const embed = new EmbedBuilder()
    .setTitle('VHT3 Hub')
    .setColor(0x5865F2)
    .addFields(
      { name: `Active VHT3 (${active.length})`, value: activeList.slice(0, 1024) },
      { name: 'Leaderboard', value: leaderboardText },
      { name: 'Total Fights Logged', value: `${stats.total_fights}`, inline: true },
      { name: 'Total Points Awarded', value: `${stats.total_points}`, inline: true },
      { name: 'Avg Points / Fight', value: stats.avg_points_per_fight.toFixed(2), inline: true },
      { name: 'Most Active', value: mostActive ? `${mostActive.ign} (${mostActive.fight_count} fights)` : 'N/A' }
    )
    .setTimestamp();

  if (top10.length > 0) {
    embed.setImage(buildChartUrl(top10.map(p => p.ign), top10.map(p => p.points_left)));
  }

  return embed;
}

/** Creates or edits the hub message to match current DB state — same edit-in-place pattern as player embeds. */
export async function resyncHub(client, guildId) {
  const settings = await query('SELECT hub_channel_id, hub_message_id FROM guild_settings WHERE guild_id = $1', [guildId]);
  const row = settings.rows[0];
  if (!row?.hub_channel_id) {
    throw new Error('No hub channel configured. Run /sethub first.');
  }

  const guild = await client.guilds.fetch(guildId);
  const channel = await guild.channels.fetch(row.hub_channel_id);
  const data = await getHubData(guildId);
  const embed = buildHubEmbed(data);

  if (row.hub_message_id) {
    try {
      const msg = await channel.messages.fetch(row.hub_message_id);
      await msg.edit({ embeds: [embed] });
      return msg.id;
    } catch {
      // message deleted externally, fall through to re-create
    }
  }

  const msg = await channel.send({ embeds: [embed] });
  await query('UPDATE guild_settings SET hub_message_id = $1 WHERE guild_id = $2', [msg.id, guildId]);
  return msg.id;
}
