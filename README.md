# PatternEdge Pro Activation Server
One code = one device, 7-day expiry, enforced server-side.

## Deploy (Render/Railway/VPS)
1. Upload this folder to Render (Web Service, Node) or any Node host.
2. Start command: `node server.js`
3. Environment variables:
   - `ADMIN_TOKEN` = a long random secret only you know
   - `RAZORPAY_WEBHOOK_SECRET` = from Razorpay dashboard (when using Razorpay)
   - `PRICE_PAISE` = 49900
4. Send Billu your server URL (https://...) to wire the app to it.

## Daily use (manual UPI sales)
1. Buyer pays ₹499 UPI, DMs proof on Telegram @J200104.
2. You verify money in your account.
3. Generate code: POST /admin/generate with header X-Admin-Token.
4. Send buyer the code. First device to enter it binds it; 7 days start then.
5. Shared code on another device = rejected. After 7 days = expired, buy again.

## Automatic (Razorpay)
Point Razorpay webhook (payment.captured) to https://your-server/razorpay-webhook.
Verified payment auto-generates a code (send to buyer via Telegram/email in the TODO step).

Note: data.json file storage is fine for early sales; move to a database when volume grows.
