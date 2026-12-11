import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { recordVerifiedSale } from "@/lib/analytics.server";
import { sessionIdSchema } from "@/lib/atsforge";
import {
  buildEntitlementCookieHeader,
  buildEntitlementResponsePayload,
  grantEntitlement,
  parsePaidTier,
} from "@/lib/entitlements.server";
import { checkRateLimit, getClientIdentifier } from "@/lib/security.server";
import { createStripeClient, getStripeSecretKey } from "@/lib/stripe.server";

const recoverRequestSchema = z.object({
  sessionId: sessionIdSchema,
  email: z.string().trim().email().max(200).optional(),
  stripeSessionId: z
    .string()
    .trim()
    .regex(/^cs_(test|live)_[a-zA-Z0-9]+$/)
    .optional(),
});

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export const Route = createFileRoute("/api/recover")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = recoverRequestSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success || (!parsed.data.email && !parsed.data.stripeSessionId)) {
          return jsonResponse(
            { error: "Provide the email used at checkout or your Stripe checkout session ID." },
            400,
          );
        }

        const clientKey = `recover:${getClientIdentifier(request, parsed.data.sessionId)}`;
        const rate = checkRateLimit(clientKey, 6, 15 * 60 * 1000);
        if (!rate.allowed) {
          return jsonResponse(
            { error: "Too many recovery attempts. Please try again in a few minutes." },
            429,
          );
        }

        const secretKey = getStripeSecretKey();
        if (!secretKey) {
          return jsonResponse({ error: "Stripe is not configured on the server." }, 500);
        }

        const stripe = createStripeClient(secretKey);
        const { sessionId, email, stripeSessionId } = parsed.data;

        try {
          let recoveredTier: ReturnType<typeof parsePaidTier> = null;
          let matchedSessionId: string | null = null;
          let matchedPaymentIntentId: string | undefined;
          let matchedAmount: number | null = null;

          if (stripeSessionId) {
            const cs = await stripe.checkout.sessions.retrieve(stripeSessionId, {
              expand: ["payment_intent"],
            });
            const pi =
              cs.payment_intent && typeof cs.payment_intent !== "string" ? cs.payment_intent : null;
            const latestCharge =
              pi?.latest_charge && typeof pi.latest_charge !== "string" ? pi.latest_charge : null;
            const isRefunded = Boolean(latestCharge?.refunded);
            const tier = parsePaidTier(cs.metadata?.["tier"]);
            if (cs.mode === "payment" && cs.payment_status === "paid" && !isRefunded && tier) {
              recoveredTier = tier;
              matchedSessionId = cs.id;
              matchedPaymentIntentId =
                typeof cs.payment_intent === "string" ? cs.payment_intent : pi?.id;
              matchedAmount = cs.amount_total;
            }
          } else if (email) {
            const list = await stripe.checkout.sessions.list({
              customer_details: { email: email.toLowerCase() },
              limit: 10,
            });
            for (const cs of list.data) {
              const tier = parsePaidTier(cs.metadata?.["tier"]);
              if (cs.mode === "payment" && cs.payment_status === "paid" && tier) {
                const piId =
                  typeof cs.payment_intent === "string" ? cs.payment_intent : cs.payment_intent?.id;
                let refunded = false;
                if (piId) {
                  const charges = await stripe.charges.list({ payment_intent: piId, limit: 1 });
                  refunded = Boolean(charges.data[0]?.refunded);
                }
                if (!refunded) {
                  recoveredTier = tier;
                  matchedSessionId = cs.id;
                  matchedPaymentIntentId = piId;
                  matchedAmount = cs.amount_total;
                  break;
                }
              }
            }
          }

          if (!recoveredTier || !matchedSessionId) {
            return jsonResponse(
              { error: "No active paid purchase was found for those details." },
              404,
            );
          }

          const refs = [matchedSessionId, matchedPaymentIntentId].filter((v): v is string =>
            Boolean(v),
          );
          const record = grantEntitlement(sessionId, recoveredTier, refs, {
            allowRebindForRecovery: true,
          });
          recordVerifiedSale({
            checkoutSessionId: matchedSessionId,
            paymentIntentId: matchedPaymentIntentId,
            sessionId,
            tier: recoveredTier,
            amountCents: matchedAmount,
          });

          const cookieHeader = buildEntitlementCookieHeader(request, sessionId, record.highestTier);
          return jsonResponse(
            {
              recovered: true,
              ...buildEntitlementResponsePayload(sessionId, record.highestTier),
            },
            200,
            { "Set-Cookie": cookieHeader },
          );
        } catch {
          return jsonResponse(
            { error: "Unable to verify purchase right now. Please try again shortly." },
            502,
          );
        }
      },
    },
  },
});
