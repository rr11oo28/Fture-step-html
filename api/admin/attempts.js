import { handler } from '../../lib/http.js';
import { requireAdmin } from '../../lib/auth.js';
import { listAttempts } from '../../lib/exam.js';

export default handler('GET', async (req, res) => {
  requireAdmin(req);
  res.json(await listAttempts());
});
