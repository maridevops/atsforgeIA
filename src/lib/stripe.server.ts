import Stripe from "stripe";
import { sessionIdSchema, type PaidTierId } from "./atsforge";
import { parsePaidTier } from "./entitlements.server";

const PRICE_ENV_MAP: Record<PaidTierId, string> = {
  job_hunter: "STRIPE_PRICE_JOB_HUNTER",
  pro_portfolio: "STRIPE_PRICE_PRO_PORTFOLIO",
  interview_ready: "STRIPE_PRICE_INTERVIEW_READY",
};

export function getStripeSecretKey(): string | null {
  const key = process.env["STRIPE_SECRET_KEY"]?.trim();
  return key && key.length > 0 ? key : null;
}

export function getStripeWebhookSecret(): string | null {
  const secret = process.env["STRIPE_WEBHOOK_SECRET"]?.trim();
  return secret && secret.length > 0 ? secret : null;
}

export function normalizeStripePriceId(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (/^price_[a-zA-Z0-9]+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/\b(price_[a-zA-Z0-9]+)\b/);
  return match?.[1] ?? null;
}

export function getStripePriceId(tier: PaidTierId): string | null {
  const envName = PRICE_ENV_MAP[tier];
  return normalizeStripePriceId(process.env[envName]);
}

export function getStripePriceEnvName(tier: PaidTierId): string {
  return PRICE_ENV_MAP[tier];
}

export function createStripeClient(secretKey?: string): Stripe {
  const key = secretKey ?? getStripeSecretKey();
  if (!key) {
    throw new Error("Missing STRIPE_SECRET_KEY environment variable.");
  }
  return new Stripe(key);
}

export interface VerifiedStripePayment {
  sessionId: string;
  tier: PaidTierId;
  checkoutSessionId: string;
  paymentIntentId: string | undefined;
}

/**
 * Retrieves a real Stripe Checkout Session server-side and verifies it is paid
 * and belongs to the expected application sessionId before granting access.
 */
export async function verifyStripeCheckoutSession(
  stripeSessionId: string,
  expectedSessionId: string,
): Promise<VerifiedStripePayment | null> {
  const secretKey = getStripeSecretKey();
  if (!secretKey) return null;

  const stripe = createStripeClient(secretKey);
  const checkoutSession = await stripe.checkout.sessions.retrieve(stripeSessionId);

  if (checkoutSession.mode !== "payment") return null;
  if (checkoutSession.payment_status !== "paid") return null;

  const rawSessionId =
    checkoutSession.metadata?.["sessionId"] || checkoutSession.client_reference_id;
  const parsedSessionId = sessionIdSchema.safeParse(rawSessionId);
  const tier = parsePaidTier(checkoutSession.metadata?.["tier"]);

  if (!parsedSessionId.success || !tier) return null;
  if (parsedSessionId.data !== expectedSessionId) return null;

  const paymentIntentId =
    typeof checkoutSession.payment_intent === "string"
      ? checkoutSession.payment_intent
      : checkoutSession.payment_intent?.id;

  return {
    sessionId: parsedSessionId.data,
    tier,
    checkoutSessionId: checkoutSession.id,
    paymentIntentId,
  };
}
