# طلّة · Talla

Loyalty cards for shops in Oman: stamps, points, tiers, cashback and offers on one card that lives in the customer's phone wallet.

## What's inside

| Part | Path | Who uses it |
|---|---|---|
| Owner console | `/app` | Dashboard, customers (smart segments, import), reviews, offers, rewards & coupons, automatic messages, card designer, branches & staff, activity log, poster, settings |
| Cashier screen | `/staff` | Staff sign in with shop code + PIN, scan the customer QR, record visits, redeem |
| Join page | `/j/:slug` | Customer scans the counter QR and gets a card |
| Card page | `/c/:token` | The customer's live card (QR, stamps, points, history, wallet buttons) |
| API | `/api/*` | Express + PostgreSQL |

### Loyalty rules
- **Stamps**: one per visit; a full card turns into a reward (stamps roll over).
- **Points**: 10 points per 1 OMR by default; 100 points = 0.500 OMR, redeemable in full or in part.
- **Tiers**: Regular → Premium (500 pts, ×1.5) → VIP (2000 pts, ×2). Upgrades happen on the same card, and higher tiers need fewer stamps.
- **Cashback**: optional percentage of each bill.
- **Offers**: points multipliers, bonus stamps or messages, targeted by audience (all, premium, at-risk, new), weekdays and hours (Muscat time).
- **Refer a friend**: each card has an invite link; the friend gets bonus stamps on joining and the inviter gets theirs after the friend's first visit.
- **Birthday gift**: bonus stamps on a visit within a week of the birthday, once a year.
- **Visit ratings**: the card asks for 1–5 stars after a visit; low ratings show as alerts on the dashboard and on the Reviews page.
- **Fraud alert**: bursts of manual stamps without a bill are flagged for review.
- **Near-shop alert**: branch locations and text are written into the Apple pass.

### Card designer
- **Three card styles**: a 3D story picture that changes with every visit, a stamp grid with 3D stamp icons, or the shop's own photo with a progress bar.
- **Per-tier designs**: Regular, Premium and VIP can each have their own style and colours; the card switches automatically on upgrade.
- Logo upload, custom colours and ten presets, choice of front fields, and shop info on the back (hours, phone, Instagram, terms, branch addresses).
- The same design module (`shared/design.js`) renders the web card, the cashier view and the Apple/Google pass (server-side PNG via resvg).

### Rewards, coupons and rules
- **Rewards menu**: items customers buy with points (e.g. karak 60 pts), redeemed by the cashier.
- **Coupons**: percent, amount or free item, sent to a smart segment or one customer, used once at the counter.
- **Visit challenge**: N visits within D days earns bonus stamps.
- **Anti-fraud**: minimum time between stamps per member, daily stamp limit, plus the burst alert.
- **Points expiry** after a period without visits, with a warning on the card.

### Smart CRM and automation
- Churn risk and predicted next visit from each customer's own rhythm; smart segments (about to churn, loyal, top spenders, birthday soon, joined but never visited, tags).
- Tags, notes (shown to the cashier), edit, delete and CSV import.
- Automatic WhatsApp messages: welcome, reward ready, thank-you, birthday, win-back (with an automatic coupon), points expiry. Without WhatsApp keys they wait in an outbox to send with one tap.

### POS API
`/api/v1` with API keys (`Authorization: Bearer tk_live_…`): `GET /me`, `GET /customers/lookup?q=`, `POST /customers`, `POST /visits`, `POST /rewards/redeem`. Webhooks (`customer.joined`, `visit.recorded`, `reward.redeemed`) are signed with HMAC-SHA256 in `X-Talla-Signature`.

## Run locally

```bash
npm install
cp .env.example .env        # set DATABASE_URL
npm run migrate && npm run seed
npm run dev                  # API on :3000, web on :5173
npm test
```

Demo data: owner `demo@talla.om` (password from `DEMO_PASSWORD`, default `talla-demo-2026`), shop code `alwaha`, cashier PIN `1234`.

## Deploy (Railway)

The `Dockerfile` builds the web app and runs `npm start`, which migrates, seeds demo data once (only if `SEED_DEMO=true` and the database is empty) and starts the server. Health check: `/healthz`.

## Environment

| Variable | Needed for |
|---|---|
| `DATABASE_URL` | Required |
| `JWT_SECRET` | Required in production |
| `PUBLIC_URL` | Links in QR codes and messages (falls back to request host) |
| `SEED_DEMO`, `DEMO_PASSWORD` | Demo shop on first boot |
| `APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, `APPLE_PASS_CERT_PEM`, `APPLE_PASS_KEY_PEM`, `APPLE_WWDR_PEM` | Apple Wallet passes |
| `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_SA_JSON` | Google Wallet passes |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` | Sending WhatsApp messages (otherwise wa.me links) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | AI assistant (otherwise rule-based suggestions) |

Until wallet keys are added, customers use the live web card at `/c/:token`.

## Card themes

Nine 3D card stories, each with 11 pictures (`web/public/strips/<theme>/0..10.jpg`, 10 = reward): house (3 colours), cups, burger, juice, cake, perfume, garden, gym, car. New shops get a theme from their business type.
