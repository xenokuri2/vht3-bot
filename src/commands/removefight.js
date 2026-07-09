import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { resyncPlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('removefight')
  .setDescription('Delete a logged fight')
  .addStringOption(o => o.setName('fight_id').setDescription('Fight ID').setRequired(true));

export async function execute(interaction) {
  const fightId = interaction.options.getString('fight_id');

  const existing = await query('SELECT vht3_discord_id FROM fights WHERE fight_id = $1', [fightId]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: 'No fight found with that ID.', ephemeral: true });
  }

  await interaction.deferReply();

  const vht3Id = existing.rows[0].vht3_discord_id;
  await query('DELETE FROM fights WHERE fight_id = $1', [fightId]);
  await resyncPlayerEmbed(interaction.client, vht3Id);

  await interaction.editReply(`Removed fight \`${fightId}\`.`);
}
