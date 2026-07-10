import { Client, GatewayIntentBits, Collection } from 'discord.js';
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { canRunCommand } from './util/permissions.js';
import { registerRoleCacheSync } from './util/roleCacheSync.js';
import { startInternalServer } from './util/internalServer.js';
import { resyncHub } from './util/hubEmbed.js';
import { query } from './db/pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'));
for (const file of commandFiles) {
  const mod = await import(`./commands/${file}`);
  client.commands.set(mod.data.name, mod);
}

// Commands anyone (vht3+) can run without a permission group configured.
// Everything else fails closed until an admin sets up a group via /permissions.
const PUBLIC_COMMANDS = new Set(['infoplayer', 'leaderboard']);

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  // /permissions and /setchannel manage their own admin-only checks internally.
  if (
    interaction.commandName !== 'permissions' &&
    interaction.commandName !== 'setchannel' &&
    interaction.commandName !== 'sethub' &&
    !PUBLIC_COMMANDS.has(interaction.commandName)
  ) {
    const allowed = await canRunCommand(interaction, interaction.commandName);
    if (!allowed) {
      return interaction.reply({
        content: `You don't have permission to run \`/${interaction.commandName}\`.`,
        ephemeral: true
      });
    }
  }

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(err);
    const payload = { content: `Something went wrong: ${err.message}`, ephemeral: true };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(payload);
    } else {
      await interaction.reply(payload);
    }
  }
});

registerRoleCacheSync(client);

client.once('ready', () => {
  startInternalServer(client);

  // Auto-refresh every guild's hub channel every 15 minutes, for anyone who hasn't
  // just logged a fight (which already triggers an immediate refresh — see logfight.js).
  setInterval(async () => {
    const { rows } = await query('SELECT guild_id FROM guild_settings WHERE hub_channel_id IS NOT NULL');
    for (const row of rows) {
      try {
        await resyncHub(client, row.guild_id);
      } catch (err) {
        console.error(`Hub refresh failed for guild ${row.guild_id}:`, err.message);
      }
    }
  }, 15 * 60 * 1000);
});

client.login(process.env.DISCORD_TOKEN);
