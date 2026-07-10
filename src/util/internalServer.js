import express from 'express';
import { resyncPlayerEmbed, removePlayerEmbed } from './playerEmbed.js';
import { resyncHub } from './hubEmbed.js';

/**
 * Only the dashboard calls this, using a shared secret — never exposed publicly.
 * Needed because only the bot process holds the Discord token and can edit messages;
 * the dashboard writes to Postgres directly, then asks the bot to reflect that change.
 */
export function startInternalServer(client) {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    if (req.headers['x-internal-secret'] !== process.env.INTERNAL_SECRET) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    next();
  });

  app.post('/internal/resync-player/:discordId', async (req, res) => {
    try {
      await resyncPlayerEmbed(client, req.params.discordId);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/internal/remove-player-embed/:discordId', async (req, res) => {
    try {
      await removePlayerEmbed(client, req.params.discordId);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/internal/resync-hub/:guildId', async (req, res) => {
    try {
      await resyncHub(client, req.params.guildId);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  const port = process.env.PORT || process.env.INTERNAL_PORT || 3001;
  app.listen(port, () => console.log(`Internal API listening on port ${port}`));
}
