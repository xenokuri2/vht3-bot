import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { removePlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('retireplayer')
  .setDescription('Retire a player (hides their embed, keeps their data)')
  .addStringOption(o => o.setName('discord_id').setDescription('Discord ID').setRequired(true));

export async function execute(interaction) {
  const discordId = interaction.options.getString('discord_id');

  const existing = await query('SELECT status FROM players WHERE discord_id = $1', [discordId]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: 'No player found with that Discord ID.', ephemeral: true });
  }
  if (existing.rows[0].status === 'retired') {
    return interaction.reply({ content: 'That player is already retired.', ephemeral: true });
  }

  await interaction.deferReply();
  await removePlayerEmbed(interaction.client, discordId);
  await query(`UPDATE players SET status = 'retired' WHERE discord_id = $1`, [discordId]);

  await interaction.editReply(`Retired player \`${discordId}\`. Data preserved, embed removed.`);
}
