import { SlashCommandBuilder, ChannelType } from 'discord.js';
import { query } from '../db/pool.js';
import { isServerAdmin } from '../util/permissions.js';

export const data = new SlashCommandBuilder()
  .setName('setchannel')
  .setDescription('Set which channel a region\'s player embeds post to (Administrator only)')
  .addStringOption(o =>
    o.setName('region').setDescription('Region').setRequired(true)
      .addChoices(
        { name: 'NA', value: 'NA' }, { name: 'SA', value: 'SA' },
        { name: 'EU', value: 'EU' }, { name: 'ME', value: 'ME' },
        { name: 'AS', value: 'AS' }, { name: 'OC', value: 'OC' }
      ))
  .addChannelOption(o =>
    o.setName('channel').setDescription('Channel for this region')
      .addChannelTypes(ChannelType.GuildText).setRequired(true));

export async function execute(interaction) {
  if (!isServerAdmin(interaction)) {
    return interaction.reply({ content: 'Only server Administrators can run this.', ephemeral: true });
  }

  const region = interaction.options.getString('region');
  const channel = interaction.options.getChannel('channel');
  const guildId = interaction.guild.id;

  await query(
    `INSERT INTO guild_settings (guild_id, region_channel_ids)
     VALUES ($1, jsonb_build_object($2::text, $3::text))
     ON CONFLICT (guild_id)
     DO UPDATE SET region_channel_ids = guild_settings.region_channel_ids || jsonb_build_object($2::text, $3::text)`,
    [guildId, region, channel.id]
  );

  await interaction.reply(`${region} player embeds will now post to ${channel}.`);
}
