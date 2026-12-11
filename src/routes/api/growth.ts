import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { isAuthorizedCronOrAdminRequest } from "@/lib/admin-auth.server";
import {
  getGrowthEngineSnapshot,
  runDueGrowthAgents,
  runGrowthAgent,
  setAutomationStatus,
  type AgentRunLog,
  type GrowthAgentId,
} from "@/lib/growth-engine.server";
import { checkRateLimit, getClientIdentifier } from "@/lib/security.server";

const growthActionSchema = z.object({
  action: z.enum(["start", "pause", "stop", "run_now", "run_due"]),
  agent: z
    .enum([
      "market_research",
      "content_production",
      "distribution",
      "commercial",
      "analytics",
      "all",
    ])
    .optional(),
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

export const Route = createFileRoute("/api/growth")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthorizedCronOrAdminRequest(request)) {
          return jsonResponse({ error: "Unauthorized" }, 401);
        }
        return jsonResponse(getGrowthEngineSnapshot());
      },
      POST: async ({ request }) => {
        if (!isAuthorizedCronOrAdminRequest(request)) {
          return jsonResponse({ error: "Unauthorized" }, 401);
        }

        const clientId = getClientIdentifier(request);
        const rate = checkRateLimit(`growth:${clientId}`, 30, 5 * 60 * 1000);
        if (!rate.allowed) {
          return jsonResponse(
            { error: `Rate limit exceeded. Retry in ${rate.retryAfterSec}s.` },
            429,
          );
        }

        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return jsonResponse({ error: "Invalid JSON payload." }, 400);
        }

        const parsed = growthActionSchema.safeParse(raw);
        if (!parsed.success) {
          return jsonResponse({ error: "Invalid growth engine command." }, 400);
        }

        const { action, agent } = parsed.data;
        let results: AgentRunLog[] = [];

        if (action === "start") {
          setAutomationStatus("running");
        } else if (action === "pause") {
          setAutomationStatus("paused");
        } else if (action === "stop") {
          setAutomationStatus("stopped");
        } else if (action === "run_due") {
          results = await runDueGrowthAgents();
        } else if (action === "run_now") {
          if (!agent || agent === "all") {
            const ordered: GrowthAgentId[] = [
              "market_research",
              "content_production",
              "distribution",
              "commercial",
              "analytics",
            ];
            for (const id of ordered) {
              results.push(await runGrowthAgent(id));
            }
          } else {
            results.push(await runGrowthAgent(agent));
          }
        }

        return jsonResponse({
          ok: true,
          results,
          snapshot: getGrowthEngineSnapshot(),
        });
      },
    },
  },
});
