import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { recordVerifiedSale } from "@/lib/analytics.server";
import { sessionIdSchema } from "@/lib/atsforge";
import {
  buildEntitlementCookieHeader,
  buildEntitlementResponsePayload,
  ENTITLEMENT_COOKIE_NAME,
  grantEntitlement,
  parseCookieHeader,
  resolveVerifiedTier,
  verifyEntitlementToken,
} from "@/lib/entitlements.server";
import { verifyStripeCheckoutSession } from "@/lib/stripe.server";

const stripeSessionIdSchema = z
  .string()
  .trim()
  .regex(/^cs_(test|live)_[a-zA-Z0-9]+$/, "Invalid Stripe checkout session ID");

export const Route = createFileRoute("/api/entitlements")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const rawSessionId = url.searchParams.get("sessionId");
        const rawStripeSessionId = url.searchParams.get("stripeSessionId");

        let sessionId: string | null = null;
        if (rawSessionId !== null) {
          const parsed = sessionIdSchema.safeParse(rawSessionId);
          if (!parsed.success) {
            return new Response(JSON.stringify({ error: "Invalid sessionId" }), {
              status: 400,
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
              },
            });
          }
          sessionId = parsed.data;
        } else {
          const cookies = parseCookieHeader(request.headers.get("cookie"));
          const token = cookies[ENTITLEMENT_COOKIE_NAME];
          const verified = token ? verifyEntitlementToken(token) : null;
          sessionId = verified?.sessionId ?? null;
        }

        if (!sessionId) {
          return new Response(
            JSON.stringify({
              sessionId: null,
              tier: "free",
              unlockedTiers: ["free"],
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
              },
            },
          );
        }

        // If returning from Stripe Checkout with {CHECKOUT_SESSION_ID}, verify directly
        // against Stripe's API server-side so delivery is immediate even if the webhook is in flight.
        if (rawStripeSessionId) {
          const parsedStripeId = stripeSessionIdSchema.safeParse(rawStripeSessionId);
          if (parsedStripeId.success) {
            try {
              const verifiedPayment = await verifyStripeCheckoutSession(
                parsedStripeId.data,
                sessionId,
              );
              if (verifiedPayment) {
                const refs = [
                  verifiedPayment.checkoutSessionId,
                  verifiedPayment.paymentIntentId,
                ].filter((v): v is string => Boolean(v));
                grantEntitlement(verifiedPayment.sessionId, verifiedPayment.tier, refs);
                recordVerifiedSale({
                  checkoutSessionId: verifiedPayment.checkoutSessionId,
                  paymentIntentId: verifiedPayment.paymentIntentId,
                  sessionId: verifiedPayment.sessionId,
                  tier: verifiedPayment.tier,
                });
              }
            } catch (err) {
              console.error("Direct Stripe checkout session verification failed", err);
            }
          }
        }

        const tier = resolveVerifiedTier(request, sessionId);
        const headers = new Headers({
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });

        if (tier !== "free") {
          headers.set("Set-Cookie", buildEntitlementCookieHeader(request, sessionId, tier));
        }

        return new Response(JSON.stringify(buildEntitlementResponsePayload(sessionId, tier)), {
          status: 200,
          headers,
        });
      },
    },
  },
});
