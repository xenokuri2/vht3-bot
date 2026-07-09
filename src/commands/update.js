import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { resyncPlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('update')
  .setDescription('Force-resync a player\'s embed from current data')
  .addStringOption(o => o.setName('discord_id').setDescription('Discord ID').setRequired(true));

export async function execute(interaction) {
  const discordId = interaction.options.getString('discord_id');

  const existing = await query('SELECT discord_id FROM players WHERE discord_id = $1', [discordId]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: 'No player found with that Discord ID.', ephemeral: true });
  }

  await interaction.deferReply();
  await resyncPlayerEmbed(interaction.client, discordId);
  await interaction.editReply(`Resynced embed for \`${discordId}\`.`);
}
