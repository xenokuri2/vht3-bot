import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { query } from '../db/pool.js';

export const data = new SlashCommandBuilder()
  .setName('leaderboard')
  .setDescription('Show the points leaderboard')
  .addStringOption(o =>
    o.setName('region').setDescription('Filter by region').setRequired(false)
      .addChoices(
        { name: 'NA', value: 'NA' }, { name: 'SA', value: 'SA' },
        { name: 'EU', value: 'EU' }, { name: 'ME', value: 'ME' },
        { name: 'AS', value: 'AS' }, { name: 'OC', value: 'OC' }
      )
  );

export async function execute(interaction) {
  const region = interaction.options.getString('region');

  const params = [interaction.guild.id];
  let regionFilter = '';
  if (region) {
    params.push(region);
    regionFilter = 'AND p.region = $2';
  }

  const { rows } = await query(
    `SELECT p.ign, p.region,
       COALESCE(SUM(f.points), 0)::int - COALESCE((SELECT SUM(points_spent) FROM purchases WHERE discord_id = p.discord_id), 0)::int AS points_left
     FROM players p
     LEFT JOIN fights f ON f.vht3_discord_id = p.discord_id
     WHERE p.guild_id = $1 AND p.status = 'active' ${regionFilter}
     GROUP BY p.discord_id
     ORDER BY points_left DESC
     LIMIT 15`,
    params
  );

  if (rows.length === 0) {
    return interaction.reply({ content: 'No players to show yet.', ephemeral: true });
  }

  const embed = new EmbedBuilder()
    .setTitle(`Leaderboard${region ? ` — ${region}` : ''}`)
    .setColor(0xf1c40f)
    .setDescription(
      rows.map((r, i) => `**${i + 1}.** ${r.ign} (${r.region}) — ${r.points_left} pts`).join('\n')
    );

  await interaction.reply({ embeds: [embed] });
}
