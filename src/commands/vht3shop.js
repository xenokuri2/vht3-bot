import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { SHOP_ITEMS, SHOP_CHOICES } from '../util/shop.js';
import { resyncPlayerEmbed } from '../util/playerEmbed.js';

export const data = new SlashCommandBuilder()
  .setName('vht3shop')
  .setDescription('Log a shop redemption for a player')
  .addUserOption(o => o.setName('user').setDescription('Discord user').setRequired(true))
  .addStringOption(o => o.setName('item').setDescription('Shop item').setRequired(true).addChoices(...SHOP_CHOICES))
  .addIntegerOption(o => o.setName('amount').setDescription('Quantity (only used for variable-qty items)').setRequired(false));

export async function execute(interaction) {
  const user = interaction.options.getUser('user');
  const itemName = interaction.options.getString('item');
  const amountInput = interaction.options.getInteger('amount');

  const player = await query('SELECT discord_id FROM players WHERE discord_id = $1', [user.id]);
  if (player.rows.length === 0) {
    return interaction.reply({ content: `${user} isn't in the system.`, ephemeral: true });
  }

  const item = SHOP_ITEMS[itemName];
  let quantity = 1;

  if (item.variableQty) {
    quantity = amountInput ?? 1;
    if (quantity < item.minQty || quantity > item.maxQty) {
      return interaction.reply({
        content: `**${itemName}** requires an amount between ${item.minQty} and ${item.maxQty}.`,
        ephemeral: true
      });
    }
  } else if (amountInput && amountInput !== 1) {
    return interaction.reply({ content: `**${itemName}** doesn't support a custom amount.`, ephemeral: true });
  }

  const pointsSpent = item.price * quantity;

  const balance = await query(
    `SELECT
       COALESCE((SELECT SUM(points) FROM fights WHERE vht3_discord_id = $1), 0)
       - COALESCE((SELECT SUM(points_spent) FROM purchases WHERE discord_id = $1), 0) AS points_left`,
    [user.id]
  );
  const pointsLeft = balance.rows[0].points_left;

  if (pointsLeft < pointsSpent) {
    return interaction.reply({
      content: `${user} only has **${pointsLeft}** points left — this costs **${pointsSpent}**.`,
      ephemeral: true
    });
  }

  await interaction.deferReply();

  await query(
    `INSERT INTO purchases (discord_id, guild_id, item, quantity, points_spent, redeemed_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [user.id, interaction.guild.id, itemName, quantity, pointsSpent, interaction.user.id]
  );

  await resyncPlayerEmbed(interaction.client, user.id);

  await interaction.editReply(
    `Redeemed **${itemName}**${item.variableQty ? ` x${quantity}` : ''} for ${user} — **${pointsSpent} points** spent.`
  );
}
