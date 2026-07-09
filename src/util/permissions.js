import { query } from '../db/pool.js';
import { PermissionFlagsBits } from 'discord.js';

/**
 * Returns true if the interacting member can run `commandName`.
 * Fail-closed: if no group grants this command in this guild, nobody but
 * Administrator/owner can run it.
 */
export async function canRunCommand(interaction, commandName) {
  const member = interaction.member;

  // Emergency override: server owner or real Discord Administrator permission
  // always bypasses the custom permission table.
  if (
    interaction.guild.ownerId === member.id ||
    member.permissions.has(PermissionFlagsBits.Administrator)
  ) {
    return true;
  }

  const memberRoleIds = [...member.roles.cache.keys()];
  if (memberRoleIds.length === 0) return false;

  const { rows } = await query(
    `SELECT 1
     FROM group_permissions gp
     JOIN group_roles gr ON gr.group_id = gp.group_id
     JOIN groups g ON g.group_id = gp.group_id
     WHERE g.guild_id = $1
       AND gp.command_name = $2
       AND gr.role_id = ANY($3::text[])
     LIMIT 1`,
    [interaction.guild.id, commandName, memberRoleIds]
  );

  return rows.length > 0;
}

/**
 * Only real Discord Administrator permission holders can manage the
 * permission table itself — avoids a lockout scenario.
 */
export function isServerAdmin(interaction) {
  return (
    interaction.guild.ownerId === interaction.member.id ||
    interaction.member.permissions.has(PermissionFlagsBits.Administrator)
  );
}
