import { query } from '../db/pool.js';
import { PermissionFlagsBits } from 'discord.js';

async function cacheMember(member) {
  const roleIds = [...member.roles.cache.keys()];
  const isAdmin =
    member.guild.ownerId === member.id ||
    member.permissions.has(PermissionFlagsBits.Administrator);

  await query(
    `INSERT INTO member_role_cache (guild_id, discord_id, role_ids, is_admin, discord_username, updated_at)
     VALUES ($1, $2, $3::jsonb, $4, $5, now())
     ON CONFLICT (guild_id, discord_id)
     DO UPDATE SET role_ids = $3::jsonb, is_admin = $4, discord_username = $5, updated_at = now()`,
    [member.guild.id, member.id, JSON.stringify(roleIds), isAdmin, member.user.username]
  );
}

/** Full sync on startup, then incremental updates via events. */
export function registerRoleCacheSync(client) {
  client.on('ready', async () => {
    for (const guild of client.guilds.cache.values()) {
      const members = await guild.members.fetch();
      for (const member of members.values()) {
        await cacheMember(member);
      }
      console.log(`Role cache synced for guild ${guild.id} (${members.size} members)`);
    }
  });

  client.on('guildMemberAdd', cacheMember);
  client.on('guildMemberUpdate', (_old, newMember) => cacheMember(newMember));
  client.on('guildMemberRemove', async (member) => {
    await query('DELETE FROM member_role_cache WHERE guild_id = $1 AND discord_id = $2', [member.guild.id, member.id]);
  });
}
