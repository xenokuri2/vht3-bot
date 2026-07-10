import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { resyncPlayerEmbed, tryResyncHub } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('unretireplayer')
  .setDescription('Bring a retired player back and restore their embed')
  .addUserOption(o => o.setName('user').setDescription('Player to unretire').setRequired(true));

export async function execute(interaction) {
  const user = interaction.options.getUser('user');

  const existing = await query('SELECT status FROM players WHERE discord_id = $1', [user.id]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: `${user.tag} isn't in the system.`, ephemeral: true, allowedMentions: { parse: [] } });
  }
  if (existing.rows[0].status === 'active') {
    return interaction.reply({ content: 'That player is already active, not retired.', ephemeral: true });
  }

  await interaction.deferReply();
  await query(`UPDATE players SET status = 'active' WHERE discord_id = $1`, [user.id]);
  await resyncPlayerEmbed(interaction.client, user.id);
  await tryResyncHub(interaction.client, interaction.guild.id);

  await interaction.editReply({ content: `Un-retired **${user.tag}**. Embed restored.`, allowedMentions: { parse: [] } });
}
