// GET /api/autofinish: runs every 15 minutes between the hourly /api/cron runs (vercel.json).
// Finishes workouts left running with the app closed (see api/_lib/autofinish.js). /api/cron
// does the same pass on the hour.
import { autoFinishPass } from './_lib/autofinish.js';
import { sendJson } from './_lib/send.js';

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  const key = (req.query && req.query.key) || '';
  if (!secret || (auth !== `Bearer ${secret}` && key !== secret)) return sendJson(res, 401, { error: 'unauthorized' });
  try {
    const log = await autoFinishPass();
    return sendJson(res, 200, { log });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message });
  }
}
