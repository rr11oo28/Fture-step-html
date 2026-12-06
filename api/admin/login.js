import { handler, HttpError } from '../../lib/http.js';
import { redis } from '../../lib/redis.js';
import { same, signAdmin } from '../../lib/auth.js';

export default handler('POST', async (req, res) => {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass) throw new HttpError(500, 'admin_not_configured');
  const user = process.env.ADMIN_USER || 'admin';
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
  const fk = 'fail:' + ip;
  if (Number((await redis('GET', fk)) || 0) >= 10) throw new HttpError(429, 'too_many');
  const b = req.body || {};
  const ok = same(b.username ?? '', user) & same(b.password ?? '', pass);
  if (!ok) {
    if ((await redis('INCR', fk)) === 1) await redis('EXPIRE', fk, 600);
    throw new HttpError(401, 'bad_login');
  }
  await redis('DEL', fk);
  res.json({ token: signAdmin() });
});
