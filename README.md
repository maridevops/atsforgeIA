# ATSForge — Automated International USD Career Kit SaaS

ATSForge turns a candidate's existing resume and target job description into an ATS-compatible single-column PDF resume for free, with optional one-time USD career packs delivered automatically via **Stripe Checkout + Webhooks** and **Google Gemini (`gemini-3.5-flash-lite`)**.

## Product & Pricing Model (One-Time USD, Zero Subscriptions)

| Tier                | Price | Deliverables                                                                                        |
| ------------------- | ----- | --------------------------------------------------------------------------------------------------- |
| **Free**            | `$0`  | 0–100 ATS score, top 3 missing keywords, truthful single-column printable PDF resume                |
| **Job Hunter**      | `$12` | Everything in Free + tailored Cover Letter + LinkedIn headline & About kit (`.txt` exports)         |
| **Pro Portfolio**   | `$24` | Everything in Job Hunter + responsive, sanitized single-file Tailwind `index.html` portfolio        |
| **Interview Ready** | `$35` | Everything in Pro Portfolio + 15 STAR-method interview answers + 3 recruiter cold outreach messages |

## Environment Variables

Copy `.env.example` and configure secrets in your hosting environment (never commit secrets):

- `GEMINI_API_KEY` — Google Gemini API key (server-side only; model: `gemini-3.5-flash-lite`).
- `STRIPE_SECRET_KEY` — Stripe Secret Key (`sk_test_...` in sandbox; `sk_live_...` only when ready for live charges).
- `STRIPE_PUBLISHABLE_KEY` — Stripe Publishable Key (`pk_test_...` or `pk_live_...`).
- `STRIPE_WEBHOOK_SECRET` — Stripe Webhook Signing Secret (`whsec_...`).
- `STRIPE_PRICE_JOB_HUNTER` — Stripe one-time USD Price ID for `$12` (`price_...`).
- `STRIPE_PRICE_PRO_PORTFOLIO` — Stripe one-time USD Price ID for `$24` (`price_...`).
- `STRIPE_PRICE_INTERVIEW_READY` — Stripe one-time USD Price ID for `$35` (`price_...`).
- `APP_URL` — Public HTTPS origin of your published app (no trailing slash).
- `VITE_DEMO_MODE` — Must be `false` in production.
- `ADMIN_PASSCODE` _(optional)_ — Owner passcode for `/admin`. If omitted, `/admin` allows a one-time first-run password claim stored with `scrypt` hashing.
- `CRON_SECRET` _(optional)_ — Shared secret for external schedulers (e.g., Google Cloud Scheduler) calling `POST /api/growth` with header `x-cron-secret`.
- `DAILY_AI_SPEND_CAP_USD` _(optional, default `5.00`)_ — Hard daily AI spend protection cap.
- `GROWTH_PUBLISH_WEBHOOK_URL` _(optional)_ — HTTPS webhook connector (e.g., Make, Zapier, Buffer) for automatic external content dispatch by the Distribution Agent.
- `ATSFORGE_DATA_DIR` _(optional)_ — Directory for persistent JSON ledgers (defaults to OS temp dir; mount a persistent disk or upgrade to Firestore/Cloud SQL for multi-instance scale).
- `VITE_SUPPORT_EMAIL` _(optional)_ — Customer support email displayed in the footer and legal pages.

## Stripe Webhook Configuration

Register `https://<YOUR_PUBLIC_APP_URL>/api/webhook` in Stripe Dashboard → **Developers → Webhooks** and select these 5 events:

1. `checkout.session.completed`
2. `checkout.session.async_payment_succeeded`
3. `charge.refunded`
4. `checkout.session.expired`
5. `checkout.session.async_payment_failed`

### Switching from Stripe Sandbox (Test) to Production (Live)

1. Activate your Stripe account for Live mode and recreate the 3 one-time USD prices (`$12`, `$24`, `$35`) in **Live** mode.
2. Create a **Live** webhook endpoint pointing to `https://<YOUR_PUBLISHED_URL>/api/webhook` with the 5 events above.
3. Update `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, and the 3 `STRIPE_PRICE_*` secrets with your Live values.
4. Ensure `VITE_DEMO_MODE=false` and `APP_URL` matches your live HTTPS domain.
5. Run a real `$12` test purchase and refund it immediately in Stripe to confirm end-to-end delivery and automatic refund revocation.

## Owner Console & ATSForge Growth Engine (`/admin`)

- Protected by `scrypt` password verification (or `ADMIN_PASSCODE`) and HMAC-signed short-lived Bearer tokens stored strictly in browser JS memory.
- Tracks **real** USD revenue, today/cumulative sales, Stripe fees, Gemini AI spend, net revenue, visits, UTM sources/campaigns, conversion rates, and redacted error logs (zero simulated data).
- Includes the **ATSForge Growth Engine** (5 agents: `market_research`, `content_production`, `distribution`, `commercial`, `analytics`) with `START AUTOMATION`, `PAUSE AUTOMATION`, `STOP AUTOMATION`, and `RUN NOW` controls.
- For continuous scheduled execution across serverless cold starts, create a free **Google Cloud Scheduler** job (every 1 hour):
  - Method: `POST`
  - URL: `https://<YOUR_PUBLISHED_URL>/api/growth`
  - Headers: `Content-Type: application/json`, `x-cron-secret: <YOUR_CRON_SECRET>`
  - Body: `{"action":"run_due"}`

## Security Controls

- Server-side paywall enforcement (`HttpOnly`, `SameSite=Lax`, `Secure` HMAC-signed cookie + server entitlement store + direct Stripe API verification).
- Stripe webhook HMAC signature verification (`stripe.webhooks.constructEvent`), event ID deduplication, transaction-to-session binding, and automatic access revocation on `charge.refunded`.
- Persistent IP/session rate limiting on `/api/generate`, `/api/checkout`, `/api/recover`, `/api/admin/auth`, and `/api/growth`.
- Daily AI spend cap (`DAILY_AI_SPEND_CAP_USD`), XML prompt-injection delimiters, strict anti-hallucination prompt rules, and server-side HTML sanitization on generated portfolios (`sanitizePortfolioHtml`).
- Secret and PII redaction in operational error logs.

## Scripts

```bash
npm run dev      # Local development server
npm run build    # Production build
npm run lint     # ESLint + Prettier verification
npm test         # Vitest security, payment & engine unit tests
```
