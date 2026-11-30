import { validateInquiry, INTERESTS } from './validate.js';

const env = process.env;
const cfg = {
  port: Number(env.PORT || 3000),
  host: env.HOST || '127.0.0.1', // Caddy proxies to this; never exposed directly
  dbPath: env.DB_PATH || './data/inquiries.db',
  origins: (env.ALLOWED_ORIGINS || 'https://jsrnetsol.com,https://www.jsrnetsol.com').split(',').map(s => s.trim()).filter(Boolean),
  policyVersion: env.PRIVACY_POLICY_VERSION || 'unknown',
  ratePerHour: Number(env.RATE_LIMIT_PER_HOUR || 5),
  maxBody: 20 * 1024,
};

export function createApp({ db, mailer, config = cfg, now = () => new Date() }) {
  const hits = new Map(); // ip -> [timestamps]

  function rateLimited(ip) {
    const t = Date.now(), windowStart = t - 3600_000;
    const list = (hits.get(ip) || []).filter(x => x > windowStart);
    list.push(t);
    hits.set(ip, list);
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.at(-1) < windowStart) hits.delete(k);
    return list.length > config.ratePerHour;
  }

  const insert = db.prepare(`INSERT INTO inquiries
    (created_at,name,company,role,email,phone,city,interest,message,consent_given,consent_at,consent_policy,ip,user_agent,page)
    VALUES (?,?,?,?,?,?,?,?,?,1,?,?,?,?,?)`);
  const setStatus = db.prepare('UPDATE inquiries SET email_status = ? WHERE id = ?');

  function send(res, status, obj, origin) {
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (origin && config.origins.includes(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Vary'] = 'Origin';
    }
    res.writeHead(status, headers);
    res.end(JSON.stringify(obj));
  }

  return async function handler(req, res) {
    const origin = req.headers.origin;
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/health' && req.method === 'GET') return send(res, 200, { ok: true });
    if (url.pathname !== '/inquiry') return send(res, 404, { ok: false, message: 'Not found' });

    if (req.method === 'OPTIONS') {
      if (!config.origins.includes(origin)) return send(res, 403, { ok: false });
      res.writeHead(204, {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        'Vary': 'Origin',
      });
      return res.end();
    }
    if (req.method !== 'POST') return send(res, 405, { ok: false, message: 'Method not allowed' }, origin);
    if (!config.origins.includes(origin)) return send(res, 403, { ok: false, message: 'Origin not allowed' }, origin);

    // Caddy sets X-Forwarded-For; the app only listens on 127.0.0.1 so this header is trustworthy.
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
    if (rateLimited(ip)) return send(res, 429, { ok: false, message: 'Too many submissions. Please try again later or call us.' }, origin);

    if (Number(req.headers['content-length'] || 0) > config.maxBody) return send(res, 413, { ok: false, message: 'Submission too large.' }, origin);

    let raw = '';
    try {
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > config.maxBody) return send(res, 413, { ok: false, message: 'Submission too large.' }, origin);
      }
    } catch { return send(res, 400, { ok: false, message: 'Bad request.' }, origin); }

    let body;
    try {
      const type = (req.headers['content-type'] || '').split(';')[0].trim();
      if (type === 'application/json') body = JSON.parse(raw);
      else if (type === 'application/x-www-form-urlencoded') body = Object.fromEntries(new URLSearchParams(raw));
      else return send(res, 415, { ok: false, message: 'Unsupported content type.' }, origin);
      if (!body || typeof body !== 'object') throw new Error();
    } catch { return send(res, 400, { ok: false, message: 'Bad request.' }, origin); }

    const v = validateInquiry(body);
    // Pretend success to bots so they don't adapt.
    if (v.spam) return send(res, 200, { ok: true }, origin);
    if (!v.ok) return send(res, 422, { ok: false, message: 'Please correct the highlighted fields.', errors: v.errors }, origin);

    const d = v.data;
    const ts = now().toISOString();
    const page = String(req.headers.referer || '').slice(0, 300);
    const ua = String(req.headers['user-agent'] || '').slice(0, 300);
    const { lastInsertRowid: id } = insert.run(ts, d.name, d.company, d.role, d.email, d.phone, d.city, d.interest, d.message, ts, config.policyVersion, ip, ua, page);

    // Saved first, so a mail outage never loses an inquiry.
    send(res, 200, { ok: true, id: Number(id) }, origin);

    try {
      await mailer.notify({ id: Number(id), ...d, interestLabel: INTERESTS[d.interest], createdAt: ts, policyVersion: config.policyVersion });
      setStatus.run('sent', id);
    } catch (err) {
      console.error(`inquiry ${id}: email failed:`, err.message);
      setStatus.run('failed', id);
    }
  };
}

export { cfg };
