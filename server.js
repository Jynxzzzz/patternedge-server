// PatternEdge Pro activation server — no dependencies, Node 18+
// Env: PORT, ADMIN_TOKEN, RAZORPAY_WEBHOOK_SECRET, PRICE_PAISE (default 49900)
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const DB = path.join(__dirname, 'data.json');
const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return { codes: {} }; } };
const save = d => fs.writeFileSync(DB, JSON.stringify(d, null, 2));
const DAY = 86400000, VALID_MS = 7 * DAY;
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token' }); res.end(JSON.stringify(obj)); };
const body = req => new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => r(b)); });
const newCode = () => 'SB-' + crypto.randomBytes(4).toString('hex').toUpperCase();

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return json(res, 200, {});
  const url = req.url.split('?')[0];

  // Admin: generate a code after manually verifying UPI payment
  if (url === '/admin/generate' && req.method === 'POST') {
    if (!process.env.ADMIN_TOKEN || req.headers['x-admin-token'] !== process.env.ADMIN_TOKEN)
      return json(res, 401, { error: 'unauthorized' });
    const d = load(), code = newCode();
    d.codes[code] = { deviceId: null, activatedAt: null, expiresAt: null, paymentId: null, createdAt: Date.now() };
    save(d); return json(res, 200, { code, validDays: 7, devices: 1 });
  }

  // Razorpay webhook: verified payment -> auto-generate code
  if (url === '/razorpay-webhook' && req.method === 'POST') {
    const raw = await body(req);
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET || '').update(raw).digest('hex');
    if (req.headers['x-razorpay-signature'] !== expected) return json(res, 400, { error: 'invalid signature' });
    const ev = JSON.parse(raw);
    if (ev.event === 'payment.captured') {
      const pay = ev.payload.payment.entity;
      if (pay.amount === +(process.env.PRICE_PAISE || 49900) && pay.currency === 'INR') {
        const d = load(), code = newCode();
        d.codes[code] = { deviceId: null, activatedAt: null, expiresAt: null, paymentId: pay.id, createdAt: Date.now() };
        save(d);
        // TODO: send `code` to buyer via Telegram/email using pay.contact / pay.email
        console.log('Verified payment', pay.id, 'code', code);
      }
    }
    return json(res, 200, { ok: true });
  }

  // App: activate code on first device; reject other devices; enforce 7-day expiry
  if ((url === '/activate' || url === '/check') && req.method === 'POST') {
    let data; try { data = JSON.parse(await body(req)); } catch { return json(res, 400, { valid: false, error: 'bad json' }); }
    const code = String(data.code || '').trim().toUpperCase(), deviceId = String(data.deviceId || '');
    if (!code || !deviceId) return json(res, 400, { valid: false, error: 'code and deviceId required' });
    const d = load(), rec = d.codes[code];
    if (!rec) return json(res, 200, { valid: false, error: 'invalid code' });
    const now = Date.now();
    if (!rec.deviceId) { // first activation binds this device + starts 7 days
      rec.deviceId = deviceId; rec.activatedAt = now; rec.expiresAt = now + VALID_MS; save(d);
    } else if (rec.deviceId !== deviceId) {
      return json(res, 200, { valid: false, error: 'code already bound to another device' });
    }
    if (now > rec.expiresAt) return json(res, 200, { valid: false, expired: true, error: 'access expired after 7 days, buy again' });
    return json(res, 200, { valid: true, expiresAt: rec.expiresAt, msLeft: rec.expiresAt - now });
  }

  if (url === '/' || url === '/index.html') {
    try { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(path.join(__dirname, 'index.html'))); }
    catch { return json(res, 404, { error: 'app not uploaded yet' }); }
  }
  if (url === '/health') return json(res, 200, { ok: true });
  json(res, 404, { error: 'not found' });
});
server.listen(process.env.PORT || 3000, () => console.log('PatternEdge server on', process.env.PORT || 3000));
