import { createFileRoute } from "@tanstack/react-router";
import { isAuthorizedAdminRequest } from "@/lib/admin-auth.server";
import { getAnalyticsSummary } from "@/lib/analytics.server";
import { GEMINI_MODEL } from "@/lib/gemini.server";
import { getGrowthEngineSnapshot } from "@/lib/growth-engine.server";
import { getAiSpendSummary } from "@/lib/security.server";
import { getStripePriceId, getStripeSecretKey, getStripeWebhookSecret } from "@/lib/stripe.server";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/api/admin/overview")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthorizedAdminRequest(request)) {
          return jsonResponse({ error: "Unauthorized" }, 401);
        }

        const analytics = getAnalyticsSummary();
        const aiSpend = getAiSpendSummary();
        const netRevenueUsd = Number(
          (analytics.grossRevenueUsd - analytics.stripeFeesUsd - aiSpend.totalUsd).toFixed(2),
        );

        const stripeKey = getStripeSecretKey();
        const stripeMode = !stripeKey
          ? "unconfigured"
          : stripeKey.startsWith("sk_live_")
            ? "live"
            : stripeKey.startsWith("sk_test_")
              ? "test"
              : "custom";

        const appUrl = (process.env["APP_URL"]?.trim() || new URL(request.url).origin).replace(
          /\/+$/,
          "",
        );

        return jsonResponse({
          analytics,
          aiSpend,
          netRevenueUsd,
          system: {
            stripeMode,
            stripeWebhookConfigured: Boolean(getStripeWebhookSecret()),
            stripePricesConfigured: {
              job_hunter: Boolean(getStripePriceId("job_hunter")),
              pro_portfolio: Boolean(getStripePriceId("pro_portfolio")),
              interview_ready: Boolean(getStripePriceId("interview_ready")),
            },
            geminiConfigured: Boolean(process.env["GEMINI_API_KEY"]?.trim()),
            geminiModel: GEMINI_MODEL,
            appUrl,
            demoMode: import.meta.env["VITE_DEMO_MODE"] === "true",
          },
          growth: getGrowthEngineSnapshot(),
        });
      },
    },
  },
});
