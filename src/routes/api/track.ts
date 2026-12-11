import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { recordVisit } from "@/lib/analytics.server";
import { checkRateLimit, getClientIdentifier } from "@/lib/security.server";

const trackSchema = z.object({
  path: z.string().max(120),
  source: z.string().max(80).optional(),
  campaign: z.string().max(80).optional(),
});

export const Route = createFileRoute("/api/track")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rate = checkRateLimit(`track:${getClientIdentifier(request)}`, 60, 10 * 60 * 1000);
        if (!rate.allowed) {
          return new Response(null, { status: 204 });
        }
        const parsed = trackSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response(null, { status: 400 });
        recordVisit(
          parsed.data.path,
          parsed.data.source || "direct",
          parsed.data.campaign || "none",
        );
        return new Response(null, { status: 204 });
      },
    },
  },
});
