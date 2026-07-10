import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { resyncPlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('update')
  .setDescription('Force-resync a player\'s embed from current data')
  .addUserOption(o => o.setName('user').setDescription('Player to resync').setRequired(true));

export async function execute(interaction) {
  const user = interaction.options.getUser('user');

  const existing = await query('SELECT discord_id FROM players WHERE discord_id = $1', [user.id]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: `${user.tag} isn't in the system.`, ephemeral: true, allowedMentions: { parse: [] } });
  }

  await interaction.deferReply();
  await resyncPlayerEmbed(interaction.client, user.id);
  await interaction.editReply({ content: `Resynced embed for **${user.tag}**.`, allowedMentions: { parse: [] } });
}
