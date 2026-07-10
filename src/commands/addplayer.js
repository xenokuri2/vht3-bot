import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { resyncPlayerEmbed, tryResyncHub } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('addplayer')
  .setDescription('Add a new player to the VHT3 system')
  .addUserOption(o => o.setName('user').setDescription('Discord user').setRequired(true))
  .addStringOption(o => o.setName('ign').setDescription('In-game name').setRequired(true))
  .addStringOption(o => o.setName('uuid').setDescription('Minecraft UUID').setRequired(true))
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
  const uuid = interaction.options.getString('uuid').trim();
  const region = interaction.options.getString('region');

  const existingPlayer = await query('SELECT status FROM players WHERE discord_id = $1', [user.id]);
  if (existingPlayer.rows.length > 0) {
    const status = existingPlayer.rows[0].status;
    return interaction.reply({
      content: status === 'retired'
        ? `${user.tag} is already in the system but retired. Use \`/unretireplayer\` instead.`
        : `${user.tag} is already an active player in the system.`,
      ephemeral: true,
      allowedMentions: { parse: [] }
    });
  }

  // Prevent the same Minecraft account being linked to a second Discord account.
  const existingUuid = await query('SELECT discord_id, ign FROM players WHERE uuid = $1', [uuid]);
  if (existingUuid.rows.length > 0) {
    return interaction.reply({
      content: `That UUID is already linked to **${existingUuid.rows[0].ign}** (<@${existingUuid.rows[0].discord_id}>).`,
      ephemeral: true,
      allowedMentions: { parse: [] }
    });
  }

  await interaction.deferReply();

  await query(
    `INSERT INTO players (discord_id, discord_name, ign, uuid, region, status, guild_id)
     VALUES ($1, $2, $3, $4, $5, 'active', $6)`,
    [user.id, user.username, ign, uuid, region, interaction.guild.id]
  );

  await resyncPlayerEmbed(interaction.client, user.id);
  await tryResyncHub(interaction.client, interaction.guild.id);

  await interaction.editReply({
    content: `Added **${ign}** (${region}) — linked to ${user.tag}.`,
    allowedMentions: { parse: [] }
  });
}
