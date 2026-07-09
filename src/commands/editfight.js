import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { parseScore, calculatePoints } from '../util/points.js';
import { resyncPlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('editfight')
  .setDescription('Correct a logged fight\'s score')
  .addStringOption(o => o.setName('fight_id').setDescription('Fight ID').setRequired(true))
  .addStringOption(o => o.setName('score').setDescription('Corrected score, e.g. "3-4"').setRequired(true));

export async function execute(interaction) {
  const fightId = interaction.options.getString('fight_id');
  const scoreInput = interaction.options.getString('score');

  const existing = await query('SELECT vht3_discord_id FROM fights WHERE fight_id = $1', [fightId]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: 'No fight found with that ID.', ephemeral: true });
  }

  let testeeRounds, vht3Rounds, points;
  try {
    ({ testeeRounds, vht3Rounds } = parseScore(scoreInput));
    points = calculatePoints(testeeRounds);
  } catch (err) {
    return interaction.reply({ content: err.message, ephemeral: true });
  }

  await interaction.deferReply();

  await query(
    `UPDATE fights SET testee_rounds = $1, vht3_rounds = $2, points = $3 WHERE fight_id = $4`,
    [testeeRounds, vht3Rounds, points, fightId]
  );

  const vht3Id = existing.rows[0].vht3_discord_id;
  await resyncPlayerEmbed(interaction.client, vht3Id);

  await interaction.editReply(`Updated fight \`${fightId}\` → **${testeeRounds}-${vht3Rounds}** (${points} pts).`);
}
