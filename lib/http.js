export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

export function handler(method, fn) {
  return async (req, res) => {
    try {
      if (req.method !== method) throw new HttpError(405, 'method');
      await fn(req, res);
    } catch (e) {
      if (e instanceof HttpError) return res.status(e.status).json({ error: e.code });
      console.error(e);
      const code = e.message === 'redis_not_configured' ? 'redis_not_configured' : 'server_error';
      res.status(500).json({ error: code });
    }
  };
}

export function studentToken(req) {
  const t = req.headers['x-student-token'];
  if (typeof t !== 'string' || t.length < 16 || t.length > 128 || !/^[\w-]+$/.test(t)) {
    throw new HttpError(401, 'auth_required');
  }
  return t;
}
