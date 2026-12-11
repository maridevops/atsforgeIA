import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { recordCheckoutInitiated, recordOperationalError } from "@/lib/analytics.server";
import { hasAccess, paidTierSchema, sessionIdSchema } from "@/lib/atsforge";
import {
  clearPendingCheckout,
  getPendingCheckout,
  resolveVerifiedTier,
  setPendingCheckout,
} from "@/lib/entitlements.server";
import { checkRateLimit, getClientIdentifier } from "@/lib/security.server";
import {
  createStripeClient,
  getStripePriceEnvName,
  getStripePriceId,
  getStripeSecretKey,
} from "@/lib/stripe.server";

const checkoutRequestSchema = z.object({
  tier: paidTierSchema,
  sessionId: sessionIdSchema,
});

function getAppBaseUrl(request: Request): string {
  const configured = process.env["APP_URL"]?.trim();
  if (configured && configured.length > 0) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin.replace(/\/+$/, "");
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/api/checkout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = checkoutRequestSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return jsonResponse({ error: "Invalid checkout request." }, 400);
        }

        const { tier, sessionId } = parsed.data;

        const rate = checkRateLimit(
          `checkout:${getClientIdentifier(request, sessionId)}`,
          15,
          60 * 60 * 1000,
        );
        if (!rate.allowed) {
          return jsonResponse(
            { error: "Too many checkout requests. Please wait a few minutes and try again." },
            429,
          );
        }

        // Duplicate payment protection: refuse checkout if the session already owns this tier or higher.
        const currentTier = resolveVerifiedTier(request, sessionId);
        if (hasAccess(currentTier, tier)) {
          return jsonResponse(
            {
              error:
                "You already own this pack (or a higher pack). Refresh your results to access it.",
              alreadyOwned: true,
              tier: currentTier,
            },
            409,
          );
        }

        const secretKey = getStripeSecretKey();
        const priceId = getStripePriceId(tier);
        if (!secretKey || !priceId) {
          console.error("Missing Stripe configuration", {
            hasSecretKey: Boolean(secretKey),
            priceEnv: getStripePriceEnvName(tier),
            hasPriceId: Boolean(priceId),
          });
          return jsonResponse(
            {
              error:
                "Stripe checkout is not configured yet. Please set STRIPE_SECRET_KEY and the Stripe price IDs.",
            },
            500,
          );
        }

        const stripe = createStripeClient(secretKey);

        // Reuse an already-open Stripe Checkout Session for the same (sessionId, tier)
        // to prevent duplicate charges from rapid clicks or retries.
        const pending = getPendingCheckout(sessionId, tier);
        if (pending) {
          try {
            const existing = await stripe.checkout.sessions.retrieve(pending.checkoutSessionId);
            if (existing.payment_status === "paid") {
              clearPendingCheckout(sessionId, tier);
              return jsonResponse(
                {
                  error: "This pack was already paid for. Refreshing your unlocked results.",
                  alreadyOwned: true,
                  tier,
                },
                409,
              );
            }
            if (existing.status === "open" && existing.url) {
              return jsonResponse({ checkoutUrl: existing.url, stripeSessionId: existing.id }, 200);
            }
            clearPendingCheckout(sessionId, tier);
          } catch {
            clearPendingCheckout(sessionId, tier);
          }
        }

        const appBaseUrl = getAppBaseUrl(request);
        const successUrl = `${appBaseUrl}/results?unlocked=true&tier=${encodeURIComponent(tier)}&stripe_session_id={CHECKOUT_SESSION_ID}`;
        const cancelUrl = `${appBaseUrl}/results?canceled=true`;

        // Short-window idempotency key guards against concurrent double-clicks creating two sessions.
        const idempotencyBucket = Math.floor(Date.now() / 60_000);
        const idempotencyKey = `atsforge_checkout_${sessionId}_${tier}_${idempotencyBucket}`;

        try {
          const checkoutSession = await stripe.checkout.sessions.create(
            {
              mode: "payment",
              line_items: [{ price: priceId, quantity: 1 }],
              client_reference_id: sessionId,
              metadata: {
                sessionId,
                tier,
              },
              payment_intent_data: {
                metadata: {
                  sessionId,
                  tier,
                },
              },
              success_url: successUrl,
              cancel_url: cancelUrl,
            },
            { idempotencyKey },
          );

          if (!checkoutSession.url || !checkoutSession.url.startsWith("https://")) {
            console.error("Stripe returned an invalid checkout URL");
            return jsonResponse({ error: "Invalid checkout URL returned by Stripe." }, 502);
          }

          setPendingCheckout(sessionId, tier, checkoutSession.id, checkoutSession.url);
          recordCheckoutInitiated();

          return jsonResponse(
            {
              checkoutUrl: checkoutSession.url,
              stripeSessionId: checkoutSession.id,
            },
            200,
          );
        } catch (err) {
          const stripeErr = err as {
            type?: unknown;
            code?: unknown;
            param?: unknown;
            statusCode?: unknown;
            message?: unknown;
          };
          const errType = typeof stripeErr?.type === "string" ? stripeErr.type : "unknown";
          const errCode = typeof stripeErr?.code === "string" ? stripeErr.code : "unknown";
          const errParam = typeof stripeErr?.param === "string" ? stripeErr.param : undefined;
          const rawMsg = typeof stripeErr?.message === "string" ? stripeErr.message : "";
          const safeMsg = rawMsg.replace(
            /\b(sk|pk|rk|whsec|acct|price|prod|cs|pi)_[a-zA-Z0-9_]+/g,
            "[REDACTED]",
          );

          recordOperationalError("/api/checkout", `${errType}:${errCode} ${safeMsg}`);
          console.error("Stripe Checkout creation failed", {
            type: errType,
            code: errCode,
            param: errParam,
            statusCode: stripeErr?.statusCode,
            message: safeMsg,
          });

          if (errType === "StripeAuthenticationError") {
            return jsonResponse(
              {
                error: "Stripe authentication failed. Check STRIPE_SECRET_KEY configuration.",
              },
              502,
            );
          }
          if (errType === "StripeInvalidRequestError") {
            return jsonResponse(
              {
                error:
                  "Stripe checkout configuration error. Please verify your Stripe Price IDs and currency settings.",
              },
              502,
            );
          }
          return jsonResponse(
            {
              error: "Unable to start Stripe checkout. Please try again.",
            },
            502,
          );
        }
      },
    },
  },
});
