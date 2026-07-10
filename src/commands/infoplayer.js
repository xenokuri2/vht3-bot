import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { buildPlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('infoplayer')
  .setDescription('Look up a player\'s full info')
  .addStringOption(o => o.setName('identifier').setDescription('Discord ID or in-game name').setRequired(true));

export async function execute(interaction) {
  const identifier = interaction.options.getString('identifier');

  const { rows } = await query(
    `SELECT p.*,
       COUNT(f.fight_id)::int AS total_fights,
       COUNT(f.fight_id) FILTER (WHERE f.points > 0)::int AS total_wins,
       COUNT(f.fight_id) FILTER (WHERE f.points = 0)::int AS total_losses,
       COALESCE(SUM(f.points), 0)::int AS total_points_earned,
       COALESCE((SELECT SUM(points_spent) FROM purchases WHERE discord_id = p.discord_id), 0)::int AS total_points_spent
     FROM players p
     LEFT JOIN fights f ON f.vht3_discord_id = p.discord_id
     WHERE p.discord_id = $1 OR LOWER(p.ign) = LOWER($1)
     GROUP BY p.discord_id`,
    [identifier]
  );

  if (rows.length === 0) {
    return interaction.reply({ content: `No player found matching "${identifier}".`, ephemeral: true });
  }

  const player = rows[0];
  const recentFights = await query(
    `SELECT fight_id, testee_rounds, vht3_rounds, points
     FROM fights WHERE vht3_discord_id = $1 ORDER BY created_at DESC LIMIT 5`,
    [player.discord_id]
  );

  const fightList = recentFights.rows.length > 0
    ? recentFights.rows.map(f => `\`${f.fight_id}\` — ${f.testee_rounds}-${f.vht3_rounds} (${f.points} pts)`).join('\n')
    : 'No fights logged yet.';

  await interaction.reply({
    embeds: [buildPlayerEmbed(player)],
    content: `**Recent fights** (IDs for \`/editfight\`/\`/removefight\`):\n${fightList}`
  });
}
