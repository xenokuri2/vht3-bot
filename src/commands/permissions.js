import { SlashCommandBuilder } from 'discord.js';
import { query } from '../db/pool.js';
import { isServerAdmin } from '../util/permissions.js';

export const data = new SlashCommandBuilder()
  .setName('permissions')
  .setDescription('Manage command permission groups (Administrator only)')
  .addSubcommand(sc =>
    sc.setName('creategroup').setDescription('Create a new permission group')
      .addStringOption(o => o.setName('name').setDescription('Group name').setRequired(true)))
  .addSubcommand(sc =>
    sc.setName('deletegroup').setDescription('Delete a group entirely')
      .addStringOption(o => o.setName('name').setDescription('Group name').setRequired(true)))
  .addSubcommand(sc =>
    sc.setName('addrole').setDescription('Add a role to a group')
      .addStringOption(o => o.setName('group').setDescription('Group name').setRequired(true))
      .addRoleOption(o => o.setName('role').setDescription('Role to add').setRequired(true)))
  .addSubcommand(sc =>
    sc.setName('removerole').setDescription('Remove a role from a group')
      .addStringOption(o => o.setName('group').setDescription('Group name').setRequired(true))
      .addRoleOption(o => o.setName('role').setDescription('Role to remove').setRequired(true)))
  .addSubcommand(sc =>
    sc.setName('grant').setDescription('Grant a command to a group')
      .addStringOption(o => o.setName('group').setDescription('Group name').setRequired(true))
      .addStringOption(o => o.setName('command').setDescription('Command name, e.g. logfight').setRequired(true)))
  .addSubcommand(sc =>
    sc.setName('revoke').setDescription('Revoke a command from a group')
      .addStringOption(o => o.setName('group').setDescription('Group name').setRequired(true))
      .addStringOption(o => o.setName('command').setDescription('Command name, e.g. logfight').setRequired(true)))
  .addSubcommand(sc =>
    sc.setName('list').setDescription('List all groups and what they can access'));

export async function execute(interaction) {
  if (!isServerAdmin(interaction)) {
    return interaction.reply({ content: 'Only server Administrators can manage permissions.', ephemeral: true });
  }

  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guild.id;

  if (sub === 'creategroup') {
    const name = interaction.options.getString('name');
    const existing = await query('SELECT 1 FROM groups WHERE guild_id = $1 AND group_name = $2', [guildId, name]);
    if (existing.rows.length > 0) {
      return interaction.reply({ content: `Group "${name}" already exists.`, ephemeral: true });
    }
    await query('INSERT INTO groups (guild_id, group_name) VALUES ($1, $2)', [guildId, name]);
    return interaction.reply(`Created group **${name}**.`);
  }

  if (sub === 'addrole') {
    const groupName = interaction.options.getString('group');
    const role = interaction.options.getRole('role');
    const group = await query('SELECT group_id FROM groups WHERE guild_id = $1 AND group_name = $2', [guildId, groupName]);
    if (group.rows.length === 0) {
      return interaction.reply({ content: `No group named "${groupName}". Create it first.`, ephemeral: true });
    }
    await query(
      'INSERT INTO group_roles (group_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [group.rows[0].group_id, role.id]
    );
    return interaction.reply(`Added ${role} to group **${groupName}**.`);
  }

  if (sub === 'deletegroup') {
    const groupName = interaction.options.getString('name');
    const result = await query('DELETE FROM groups WHERE guild_id = $1 AND group_name = $2', [guildId, groupName]);
    if (result.rowCount === 0) {
      return interaction.reply({ content: `No group named "${groupName}".`, ephemeral: true });
    }
    return interaction.reply(`Deleted group **${groupName}** and all its role/command grants.`);
  }

  if (sub === 'removerole') {
    const groupName = interaction.options.getString('group');
    const role = interaction.options.getRole('role');
    const group = await query('SELECT group_id FROM groups WHERE guild_id = $1 AND group_name = $2', [guildId, groupName]);
    if (group.rows.length === 0) {
      return interaction.reply({ content: `No group named "${groupName}".`, ephemeral: true });
    }
    await query('DELETE FROM group_roles WHERE group_id = $1 AND role_id = $2', [group.rows[0].group_id, role.id]);
    return interaction.reply(`Removed ${role} from group **${groupName}**.`);
  }

  if (sub === 'grant') {
    const groupName = interaction.options.getString('group');
    const command = interaction.options.getString('command');
    const group = await query('SELECT group_id FROM groups WHERE guild_id = $1 AND group_name = $2', [guildId, groupName]);
    if (group.rows.length === 0) {
      return interaction.reply({ content: `No group named "${groupName}". Create it first.`, ephemeral: true });
    }
    await query(
      'INSERT INTO group_permissions (group_id, command_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [group.rows[0].group_id, command]
    );
    return interaction.reply(`Granted \`/${command}\` to group **${groupName}**.`);
  }

  if (sub === 'revoke') {
    const groupName = interaction.options.getString('group');
    const command = interaction.options.getString('command');
    const group = await query('SELECT group_id FROM groups WHERE guild_id = $1 AND group_name = $2', [guildId, groupName]);
    if (group.rows.length === 0) {
      return interaction.reply({ content: `No group named "${groupName}".`, ephemeral: true });
    }
    await query('DELETE FROM group_permissions WHERE group_id = $1 AND command_name = $2', [group.rows[0].group_id, command]);
    return interaction.reply(`Revoked \`/${command}\` from group **${groupName}**.`);
  }

  if (sub === 'list') {
    const { rows } = await query(
      `SELECT g.group_name,
         ARRAY_AGG(DISTINCT gr.role_id) FILTER (WHERE gr.role_id IS NOT NULL) AS role_ids,
         ARRAY_AGG(DISTINCT gp.command_name) FILTER (WHERE gp.command_name IS NOT NULL) AS commands
       FROM groups g
       LEFT JOIN group_roles gr ON gr.group_id = g.group_id
       LEFT JOIN group_permissions gp ON gp.group_id = g.group_id
       WHERE g.guild_id = $1
       GROUP BY g.group_id, g.group_name`,
      [guildId]
    );
    if (rows.length === 0) {
      return interaction.reply({ content: 'No permission groups configured yet.', ephemeral: true });
    }
    const text = rows.map(r =>
      `**${r.group_name}**\nRoles: ${(r.role_ids || []).map(id => `<@&${id}>`).join(', ') || 'none'}\nCommands: ${(r.commands || []).join(', ') || 'none'}`
    ).join('\n\n');
    return interaction.reply({ content: text, ephemeral: true });
  }
}
