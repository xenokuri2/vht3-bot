import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { removePlayerEmbed, tryResyncHub } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('removeplayer')
  .setDescription('PERMANENTLY delete a player and all their fight/purchase history')
  .addUserOption(o => o.setName('user').setDescription('Player to delete').setRequired(true))
  .addStringOption(o =>
    o.setName('confirm').setDescription('Type DELETE to confirm — this cannot be undone').setRequired(true)
  );

export async function execute(interaction) {
  const user = interaction.options.getUser('user');
  const confirm = interaction.options.getString('confirm');

  if (confirm !== 'DELETE') {
    return interaction.reply({
      content: 'Type `DELETE` exactly in the confirm field to proceed. Nothing was removed.',
      ephemeral: true
    });
  }

  const existing = await query('SELECT ign FROM players WHERE discord_id = $1', [user.id]);
  if (existing.rows.length === 0) {
    return interaction.reply({ content: `${user.tag} isn't in the system.`, ephemeral: true, allowedMentions: { parse: [] } });
  }

  await interaction.deferReply();
  await removePlayerEmbed(interaction.client, user.id);
  await tryResyncHub(interaction.client, interaction.guild.id);
  // Fights and purchases are removed automatically via ON DELETE CASCADE (see migrations/002_addendum.sql).
  await query('DELETE FROM players WHERE discord_id = $1', [user.id]);

  await interaction.editReply({
    content: `Permanently deleted **${existing.rows[0].ign}** (${user.tag}) and all their fight/purchase history.`,
    allowedMentions: { parse: [] }
  });
}
