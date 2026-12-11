import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  claimInitialAdminPassword,
  getAdminSetupStatus,
  isAuthorizedAdminRequest,
  issueAdminToken,
  verifyAdminPassword,
} from "@/lib/admin-auth.server";
import { checkRateLimit, getClientIdentifier } from "@/lib/security.server";

const authBodySchema = z.object({
  action: z.enum(["claim", "login"]),
  password: z.string().min(1).max(128),
});

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/api/admin/auth")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const setup = getAdminSetupStatus();
        return jsonResponse({
          ...setup,
          authenticated: isAuthorizedAdminRequest(request),
        });
      },
      POST: async ({ request }) => {
        const clientId = getClientIdentifier(request);
        const rate = checkRateLimit(`admin-auth:${clientId}`, 10, 15 * 60 * 1000);
        if (!rate.allowed) {
          return jsonResponse(
            {
              error: `Too many authentication attempts. Try again in ${rate.retryAfterSec} seconds.`,
            },
            429,
          );
        }

        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return jsonResponse({ error: "Invalid JSON payload." }, 400);
        }

        const parsed = authBodySchema.safeParse(raw);
        if (!parsed.success) {
          return jsonResponse({ error: "Invalid authentication request." }, 400);
        }

        const { action, password } = parsed.data;
        if (action === "claim") {
          const claim = claimInitialAdminPassword(password);
          if (!claim.ok) {
            return jsonResponse({ error: claim.error ?? "Unable to set password." }, 400);
          }
          const issued = issueAdminToken();
          return jsonResponse({
            ok: true,
            token: issued.token,
            expiresAt: issued.expiresAt,
          });
        }

        if (!verifyAdminPassword(password)) {
          return jsonResponse({ error: "Invalid admin password." }, 401);
        }

        const issued = issueAdminToken();
        return jsonResponse({
          ok: true,
          token: issued.token,
          expiresAt: issued.expiresAt,
        });
      },
    },
  },
});
