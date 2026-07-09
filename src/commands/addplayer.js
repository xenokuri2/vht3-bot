import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { resyncPlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('addplayer')
  .setDescription('Add a new player to the VHT3 system')
  .addUserOption(o => o.setName('user').setDescription('Discord user').setRequired(true))
  .addStringOption(o => o.setName('ign').setDescription('In-game name').setRequired(true))
  .addStringOption(o =>
    o.setName('region').setDescription('Region').setRequired(true)
      .addChoices(
        { name: 'NA', value: 'NA' }, { name: 'SA', value: 'SA' },
        { name: 'EU', value: 'EU' }, { name: 'ME', value: 'ME' },
        { name: 'AS', value: 'AS' }, { name: 'OC', value: 'OC' }
      )
  );

export async function execute(interaction) {
  const user = interaction.options.getUser('user');
  const ign = interaction.options.getString('ign');
  const region = interaction.options.getString('region');

  const existing = await query('SELECT status FROM players WHERE discord_id = $1', [user.id]);
  if (existing.rows.length > 0) {
    const status = existing.rows[0].status;
    return interaction.reply({
      content: status === 'retired'
        ? `${user} is already in the system but retired. Use \`/unretireplayer\` instead.`
        : `${user} is already an active player in the system.`,
      ephemeral: true
    });
  }

  await interaction.deferReply();

  await query(
    `INSERT INTO players (discord_id, discord_name, ign, region, status, guild_id)
     VALUES ($1, $2, $3, $4, 'active', $5)`,
    [user.id, user.username, ign, region, interaction.guild.id]
  );

  await resyncPlayerEmbed(interaction.client, user.id);

  await interaction.editReply(`Added ${user} as **${ign}** (${region}).`);
}
