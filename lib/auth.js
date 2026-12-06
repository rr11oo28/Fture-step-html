import crypto from 'crypto';
import { HttpError } from './http.js';

const secret = () => process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
const hmac = (s) => crypto.createHmac('sha256', secret()).update(s).digest('hex');
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
export const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

export function signAdmin() {
  const exp = String(Date.now() + 12 * 3600 * 1000);
  return `${exp}.${hmac(exp)}`;
}

export function requireAdmin(req) {
  const h = req.headers.authorization || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [exp, sig] = t.split('.');
  if (secret() && exp && sig) {
    const good = hmac(exp);
    if (sig.length === good.length &&
        crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good)) &&
        Date.now() < Number(exp)) return;
  }
  throw new HttpError(401, 'unauthorized');
}
