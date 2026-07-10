import { SlashCommandBuilder, ChannelType } from 'discord.js';
import { query } from '../db/pool.js';
import { isServerAdmin } from '../util/permissions.js';
import { resyncHub } from '../util/hubEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('sethub')
  .setDescription('Set the channel for the all-VHT3 overview (leaderboard + stats + chart)')
  .addChannelOption(o =>
    o.setName('channel').setDescription('Hub channel')
      .addChannelTypes(ChannelType.GuildText).setRequired(true));

export async function execute(interaction) {
  if (!isServerAdmin(interaction)) {
    return interaction.reply({ content: 'Only server Administrators can run this.', ephemeral: true });
  }

  const channel = interaction.options.getChannel('channel');
  const guildId = interaction.guild.id;

  await interaction.deferReply();

  await query(
    `INSERT INTO guild_settings (guild_id, hub_channel_id, hub_message_id)
     VALUES ($1, $2, NULL)
     ON CONFLICT (guild_id) DO UPDATE SET hub_channel_id = $2, hub_message_id = NULL`,
    [guildId, channel.id]
  );

  await resyncHub(interaction.client, guildId);

  await interaction.editReply(`Hub channel set to ${channel}. It'll auto-refresh from here on.`);
}
