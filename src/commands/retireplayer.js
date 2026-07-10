import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { removePlayerEmbed, tryResyncHub } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('retireplayer')
  .setDescription('Retire a player (hides their embed, keeps their data)')
  .addUserOption(o => o.setName('user').setDescription('Player to retire').setRequired(true));

export async function execute(interaction) {
  const user = interaction.options.getUser('user');

  const existing = await query('SELECT status FROM players WHERE discord_id = $1', [user.id]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: `${user.tag} isn't in the system.`, ephemeral: true, allowedMentions: { parse: [] } });
  }
  if (existing.rows[0].status === 'retired') {
    return interaction.reply({ content: 'That player is already retired.', ephemeral: true });
  }

  await interaction.deferReply();
  await removePlayerEmbed(interaction.client, user.id);
  await tryResyncHub(interaction.client, interaction.guild.id);
  await query(`UPDATE players SET status = 'retired' WHERE discord_id = $1`, [user.id]);

  await interaction.editReply({ content: `Retired **${user.tag}**. Data preserved, embed removed.`, allowedMentions: { parse: [] } });
}
