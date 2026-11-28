# طلّة · Talla

Loyalty cards for shops in Oman: stamps, points, tiers, cashback and offers on one card that lives in the customer's phone wallet.

## What's inside

| Part | Path | Who uses it |
|---|---|---|
| Owner console | `/app` | Shop owner: dashboard, customers, offers, card design, branches & staff, settings |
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
- **Fraud alert**: bursts of manual stamps without a bill are flagged for review.
- **Near-shop alert**: branch locations and text are written into the Apple pass.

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
