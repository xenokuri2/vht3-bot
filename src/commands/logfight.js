import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { parseScore, calculatePoints } from '../util/points.js';
import { resyncPlayerEmbed, tryResyncHub } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('logfight')
  .setDescription('Log a VHT3 fight result')
  .addUserOption(o => o.setName('vht3').setDescription('The VHT3 who fought').setRequired(true))
  .addStringOption(o => o.setName('message_link').setDescription('Link to the result post').setRequired(true))
  .addStringOption(o => o.setName('score').setDescription('Score, e.g. "3-4"').setRequired(true));

export async function execute(interaction) {
  const user = interaction.options.getUser('vht3');
  const messageLink = interaction.options.getString('message_link');
  const scoreInput = interaction.options.getString('score');

  const player = await query('SELECT discord_id FROM players WHERE discord_id = $1', [user.id]);
  if (player.rows.length === 0) {
    return interaction.reply({
      content: `${user.tag} isn't in the system. Use \`/addplayer\` first.`,
      ephemeral: true,
      allowedMentions: { parse: [] }
    });
  }

  let testeeRounds, vht3Rounds, points;
  try {
    ({ testeeRounds, vht3Rounds } = parseScore(scoreInput));
    points = calculatePoints(testeeRounds);
  } catch (err) {
    return interaction.reply({ content: err.message, ephemeral: true });
  }

  await interaction.deferReply();

  const { rows } = await query(
    `INSERT INTO fights (vht3_discord_id, guild_id, message_link, testee_rounds, vht3_rounds, points, logged_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING fight_id`,
    [user.id, interaction.guild.id, messageLink, testeeRounds, vht3Rounds, points, interaction.user.id]
  );

  await resyncPlayerEmbed(interaction.client, user.id);
  await tryResyncHub(interaction.client, interaction.guild.id);

  await interaction.editReply({
    content:
      `Logged fight for **${user.tag}**: **${testeeRounds}-${vht3Rounds}** → **${points} point${points === 1 ? '' : 's'}**\n` +
      `Fight ID (for \`/editfight\`/\`/removefight\`): \`${rows[0].fight_id}\``,
    allowedMentions: { parse: [] }
  });
}
