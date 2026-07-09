import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { resyncPlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('unretireplayer')
  .setDescription('Bring a retired player back and restore their embed')
  .addStringOption(o => o.setName('discord_id').setDescription('Discord ID').setRequired(true));

export async function execute(interaction) {
  const discordId = interaction.options.getString('discord_id');

  const existing = await query('SELECT status FROM players WHERE discord_id = $1', [discordId]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: 'No player found with that Discord ID.', ephemeral: true });
  }
  if (existing.rows[0].status === 'active') {
    return interaction.reply({ content: 'That player is already active, not retired.', ephemeral: true });
  }

  await interaction.deferReply();
  await query(`UPDATE players SET status = 'active' WHERE discord_id = $1`, [discordId]);
  await resyncPlayerEmbed(interaction.client, discordId);

  await interaction.editReply(`Un-retired player \`${discordId}\`. Embed restored.`);
}
