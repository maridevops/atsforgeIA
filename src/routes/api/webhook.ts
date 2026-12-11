import { createFileRoute } from "@tanstack/react-router";
import type Stripe from "stripe";
import {
  markSaleRefunded,
  recordOperationalError,
  recordVerifiedSale,
} from "@/lib/analytics.server";
import { sessionIdSchema } from "@/lib/atsforge";
import {
  clearPendingCheckout,
  grantEntitlement,
  isStripeEventProcessed,
  markStripeEventProcessed,
  parsePaidTier,
  revokeEntitlementByPaymentRef,
} from "@/lib/entitlements.server";
import {
  createStripeClient,
  getStripeSecretKey,
  getStripeWebhookSecret,
} from "@/lib/stripe.server";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function extractSessionAndTier(checkoutSession: Stripe.Checkout.Session) {
  const rawSessionId =
    checkoutSession.metadata?.["sessionId"] || checkoutSession.client_reference_id;
  const sessionParsed = sessionIdSchema.safeParse(rawSessionId);
  const tier = parsePaidTier(checkoutSession.metadata?.["tier"]);
  if (!sessionParsed.success || !tier) return null;

  const paymentIntentId =
    typeof checkoutSession.payment_intent === "string"
      ? checkoutSession.payment_intent
      : checkoutSession.payment_intent?.id;

  return {
    sessionId: sessionParsed.data,
    tier,
    paymentIntentId,
    paymentRefs: [checkoutSession.id, paymentIntentId].filter((v): v is string => Boolean(v)),
  };
}

export const Route = createFileRoute("/api/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const webhookSecret = getStripeWebhookSecret();
        const secretKey = getStripeSecretKey();
        if (!webhookSecret || !secretKey) {
          recordOperationalError("/api/webhook", "Missing Stripe webhook secrets");
          return jsonResponse({ error: "Stripe webhook is not configured." }, 500);
        }

        const signature = request.headers.get("stripe-signature");
        if (!signature) {
          return jsonResponse({ error: "Missing stripe-signature header." }, 400);
        }

        const rawBody = await request.text();
        const stripe = createStripeClient(secretKey);

        let event: Stripe.Event;
        try {
          event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
        } catch {
          recordOperationalError("/api/webhook", "Invalid Stripe webhook signature");
          return jsonResponse({ error: "Invalid Stripe webhook signature." }, 400);
        }

        // Idempotent event handling: safely acknowledge duplicate webhook deliveries.
        if (isStripeEventProcessed(event.id)) {
          return jsonResponse({ received: true, duplicate: true }, 200);
        }

        if (
          event.type === "checkout.session.completed" ||
          event.type === "checkout.session.async_payment_succeeded"
        ) {
          const checkoutSession = event.data.object as Stripe.Checkout.Session;
          if (checkoutSession.mode !== "payment" || checkoutSession.payment_status !== "paid") {
            markStripeEventProcessed(event.id);
            return jsonResponse({ received: true, status: "unpaid_ignored" }, 200);
          }

          const extracted = extractSessionAndTier(checkoutSession);
          if (!extracted) {
            recordOperationalError("/api/webhook", "Paid checkout session missing metadata");
            return jsonResponse({ error: "Missing valid metadata (sessionId, tier)." }, 400);
          }

          const record = grantEntitlement(
            extracted.sessionId,
            extracted.tier,
            extracted.paymentRefs,
          );
          recordVerifiedSale({
            checkoutSessionId: checkoutSession.id,
            paymentIntentId: extracted.paymentIntentId,
            sessionId: extracted.sessionId,
            tier: extracted.tier,
            amountCents: checkoutSession.amount_total,
          });
          markStripeEventProcessed(event.id);

          return jsonResponse(
            {
              received: true,
              unlocked: true,
              sessionId: record.sessionId,
              tier: record.highestTier,
            },
            200,
          );
        }

        if (event.type === "charge.refunded") {
          const charge = event.data.object as Stripe.Charge;
          const paymentIntentId =
            typeof charge.payment_intent === "string"
              ? charge.payment_intent
              : charge.payment_intent?.id;
          if (paymentIntentId && charge.refunded) {
            revokeEntitlementByPaymentRef(paymentIntentId);
            markSaleRefunded(paymentIntentId);
          }
          markStripeEventProcessed(event.id);
          return jsonResponse({ received: true, refunded: Boolean(charge.refunded) }, 200);
        }

        if (
          event.type === "checkout.session.expired" ||
          event.type === "checkout.session.async_payment_failed"
        ) {
          const checkoutSession = event.data.object as Stripe.Checkout.Session;
          const extracted = extractSessionAndTier(checkoutSession);
          if (extracted) {
            clearPendingCheckout(extracted.sessionId, extracted.tier);
          }
          markStripeEventProcessed(event.id);
          return jsonResponse({ received: true, cleared: true }, 200);
        }

        markStripeEventProcessed(event.id);
        return jsonResponse({ received: true, ignored: true }, 200);
      },
    },
  },
});
