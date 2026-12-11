import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Type } from "@google/genai";
import { getAnalyticsSummary, recordOperationalError } from "./analytics.server";
import { createGeminiClient, GEMINI_MODEL } from "./gemini.server";
import {
  canSpendAiBudget,
  getAiSpendSummary,
  recordAiUsage,
  redactSensitiveText,
} from "./security.server";

export type GrowthAgentId =
  "market_research" | "content_production" | "distribution" | "commercial" | "analytics";

export type AutomationStatus = "running" | "paused" | "stopped";

export interface GrowthOpportunity {
  id: string;
  topic: string;
  channel: string;
  painPoint: string;
  angle: string;
  createdAt: string;
}

export interface GrowthContentItem {
  id: string;
  hash: string;
  platform: string;
  title: string;
  body: string;
  utmLink: string;
  status: "draft_ready" | "published";
  publishedUrl?: string;
  scheduledFor: string;
  createdAt: string;
}

export interface GrowthCommercialRec {
  id: string;
  category: "outreach" | "partnership" | "conversion";
  title: string;
  details: string;
  createdAt: string;
}

export interface AgentRunLog {
  id: string;
  agent: GrowthAgentId;
  status: "success" | "skipped" | "error";
  summary: string;
  durationMs: number;
  createdAt: string;
}

export interface AgentSchedule {
  intervalMinutes: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
}

interface PersistedGrowthState {
  status: AutomationStatus;
  schedules: Record<GrowthAgentId, AgentSchedule>;
  opportunities: GrowthOpportunity[];
  contentItems: GrowthContentItem[];
  contentHashes: string[];
  commercialRecommendations: GrowthCommercialRec[];
  logs: AgentRunLog[];
}

interface GlobalGrowthRuntime extends PersistedGrowthState {
  loaded: boolean;
  runningAgents: Set<GrowthAgentId>;
  timer?: ReturnType<typeof setInterval> | undefined;
}

const GLOBAL_KEY = "__atsforge_growth_engine__";

const DEFAULT_INTERVALS_MIN: Record<GrowthAgentId, number> = {
  market_research: 120, // every 2 hours
  content_production: 1440, // daily
  distribution: 1440, // daily
  commercial: 1440, // daily
  analytics: 60, // every hour
};

function defaultSchedules(): Record<GrowthAgentId, AgentSchedule> {
  return {
    market_research: {
      intervalMinutes: DEFAULT_INTERVALS_MIN.market_research,
      lastRunAt: null,
      nextRunAt: null,
    },
    content_production: {
      intervalMinutes: DEFAULT_INTERVALS_MIN.content_production,
      lastRunAt: null,
      nextRunAt: null,
    },
    distribution: {
      intervalMinutes: DEFAULT_INTERVALS_MIN.distribution,
      lastRunAt: null,
      nextRunAt: null,
    },
    commercial: {
      intervalMinutes: DEFAULT_INTERVALS_MIN.commercial,
      lastRunAt: null,
      nextRunAt: null,
    },
    analytics: {
      intervalMinutes: DEFAULT_INTERVALS_MIN.analytics,
      lastRunAt: null,
      nextRunAt: null,
    },
  };
}

function getRuntime(): GlobalGrowthRuntime {
  const g = globalThis as unknown as Record<string, GlobalGrowthRuntime | undefined>;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      status: "paused",
      schedules: defaultSchedules(),
      opportunities: [],
      contentItems: [],
      contentHashes: [],
      commercialRecommendations: [],
      logs: [],
      loaded: false,
      runningAgents: new Set(),
    };
  }
  return g[GLOBAL_KEY]!;
}

function getGrowthFilePath(): string {
  const customDir = process.env["ATSFORGE_DATA_DIR"]?.trim();
  const baseDir = customDir ? path.resolve(customDir) : os.tmpdir();
  return path.join(baseDir, "atsforge-growth-engine.json");
}

function loadGrowthState(rt: GlobalGrowthRuntime): void {
  if (rt.loaded) return;
  rt.loaded = true;
  try {
    const filePath = getGrowthFilePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedGrowthState>;
    if (parsed.status === "running" || parsed.status === "paused" || parsed.status === "stopped") {
      rt.status = parsed.status;
    }
    if (parsed.schedules) rt.schedules = { ...defaultSchedules(), ...parsed.schedules };
    if (Array.isArray(parsed.opportunities)) rt.opportunities = parsed.opportunities.slice(-50);
    if (Array.isArray(parsed.contentItems)) rt.contentItems = parsed.contentItems.slice(-100);
    if (Array.isArray(parsed.contentHashes)) rt.contentHashes = parsed.contentHashes.slice(-500);
    if (Array.isArray(parsed.commercialRecommendations)) {
      rt.commercialRecommendations = parsed.commercialRecommendations.slice(-50);
    }
    if (Array.isArray(parsed.logs)) rt.logs = parsed.logs.slice(-150);
  } catch {
    // Graceful memory fallback
  }
}

function saveGrowthState(rt: GlobalGrowthRuntime): void {
  try {
    const filePath = getGrowthFilePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const payload: PersistedGrowthState = {
      status: rt.status,
      schedules: rt.schedules,
      opportunities: rt.opportunities.slice(-50),
      contentItems: rt.contentItems.slice(-100),
      contentHashes: rt.contentHashes.slice(-500),
      commercialRecommendations: rt.commercialRecommendations.slice(-50),
      logs: rt.logs.slice(-150),
    };
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch {
    // Ignore read-only fs errors
  }
}

function getAppUrl(): string {
  return (process.env["APP_URL"]?.trim() || "http://localhost:3000").replace(/\/+$/, "");
}

function sha256(text: string): string {
  return crypto.createHash("sha256").update(text.trim().toLowerCase()).digest("hex").slice(0, 16);
}

function appendLog(
  rt: GlobalGrowthRuntime,
  agent: GrowthAgentId,
  status: AgentRunLog["status"],
  summary: string,
  durationMs: number,
): void {
  rt.logs.unshift({
    id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    agent,
    status,
    summary: redactSensitiveText(summary).slice(0, 300),
    durationMs,
    createdAt: new Date().toISOString(),
  });
  if (rt.logs.length > 150) rt.logs.length = 150;
}

async function callGeminiJsonWithTimeout<T>(
  systemInstruction: string,
  prompt: string,
  responseSchema: Parameters<
    ReturnType<typeof createGeminiClient>["models"]["generateContent"]
  >[0]["config"] extends infer C
    ? C extends { responseSchema?: infer S }
      ? S
      : never
    : never,
  timeoutMs = 25_000,
): Promise<T> {
  const apiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  const budget = canSpendAiBudget();
  if (!budget.allowed) {
    throw new Error("Daily AI spend cap reached.");
  }

  const ai = createGeminiClient(apiKey);
  let lastErr: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini agent request timed out")), timeoutMs),
        ),
      ]);
      const text = (response.text ?? "").trim();
      recordAiUsage(prompt.length + systemInstruction.length, text.length);
      return JSON.parse(text) as T;
    } catch (err) {
      lastErr = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 700));
      }
    }
  }
  throw lastErr;
}

async function runMarketResearchAgent(rt: GlobalGrowthRuntime): Promise<string> {
  const existingTopics = rt.opportunities
    .slice(-10)
    .map((o) => o.topic)
    .join("; ");
  const data = await callGeminiJsonWithTimeout<{
    opportunities: { topic: string; channel: string; painPoint: string; angle: string }[];
  }>(
    "You are an ethical SaaS market researcher for ATSForge (free ATS resume checker + one-time USD career packs $12/$24/$35, no subscriptions). Never suggest spam, fake accounts, or fake testimonials. Write in English.",
    `Identify 3 distinct, legitimate international acquisition opportunities (trends, candidate pain points, free communities, or partnership ideas) for ATSForge. Avoid repeating these recent topics: ${existingTopics || "none"}.`,
    {
      type: Type.OBJECT,
      properties: {
        opportunities: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              channel: { type: Type.STRING },
              painPoint: { type: Type.STRING },
              angle: { type: Type.STRING },
            },
            required: ["topic", "channel", "painPoint", "angle"],
          },
        },
      },
      required: ["opportunities"],
    },
  );

  const now = new Date().toISOString();
  let added = 0;
  for (const item of data.opportunities.slice(0, 3)) {
    rt.opportunities.unshift({
      id: `opp_${Date.now().toString(36)}_${added}`,
      topic: item.topic,
      channel: item.channel,
      painPoint: item.painPoint,
      angle: item.angle,
      createdAt: now,
    });
    added++;
  }
  return `Identified ${added} new market opportunities.`;
}

async function runContentProductionAgent(rt: GlobalGrowthRuntime): Promise<string> {
  const appUrl = getAppUrl();
  const topOpp = rt.opportunities[0];
  const focus = topOpp
    ? `Topic: ${topOpp.topic} | Pain point: ${topOpp.painPoint} | Angle: ${topOpp.angle}`
    : "ATS resume keyword gaps, single-column PDF parsing, and one-time USD pricing without subscriptions.";

  const data = await callGeminiJsonWithTimeout<{
    posts: { platform: string; title: string; body: string }[];
  }>(
    "You are a B2C SaaS copywriter for ATSForge. Write crisp, honest English marketing and educational content promoting the free ATS analyzer (/builder). Never invent testimonials, fake metrics, or hiring guarantees. Respect community anti-spam norms.",
    `Generate 3 unique English pieces (1 LinkedIn post, 1 X post, and 1 faceless YouTube Shorts/TikTok script) based on: ${focus}.`,
    {
      type: Type.OBJECT,
      properties: {
        posts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              platform: { type: Type.STRING },
              title: { type: Type.STRING },
              body: { type: Type.STRING },
            },
            required: ["platform", "title", "body"],
          },
        },
      },
      required: ["posts"],
    },
  );

  const now = Date.now();
  let added = 0;
  for (const post of data.posts.slice(0, 3)) {
    const hash = sha256(`${post.platform}:${post.title}:${post.body}`);
    if (rt.contentHashes.includes(hash)) continue;
    rt.contentHashes.push(hash);

    const slugSource = post.platform.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const utmLink = `${appUrl}/builder?utm_source=${encodeURIComponent(slugSource)}&utm_medium=growth_engine&utm_campaign=automated_content`;
    const scheduledFor = new Date(now + (added + 1) * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    rt.contentItems.unshift({
      id: `cnt_${now.toString(36)}_${added}`,
      hash,
      platform: post.platform,
      title: post.title,
      body: post.body,
      utmLink,
      status: "draft_ready",
      scheduledFor,
      createdAt: new Date(now).toISOString(),
    });
    added++;
  }
  return `Produced ${added} unique English content drafts with UTM tracking.`;
}

async function runDistributionAgent(rt: GlobalGrowthRuntime): Promise<string> {
  const webhookUrl = process.env["GROWTH_PUBLISH_WEBHOOK_URL"]?.trim();
  const pendingDrafts = rt.contentItems.filter((c) => c.status === "draft_ready").slice(0, 2);

  if (pendingDrafts.length === 0) {
    return "Distribution calendar up to date (0 pending drafts).";
  }

  // Only dispatch externally if an authorized HTTPS webhook connector (e.g., Make/Zapier/Buffer) is configured
  if (webhookUrl && webhookUrl.startsWith("https://")) {
    let published = 0;
    for (const draft of pendingDrafts) {
      try {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: "atsforge_growth_engine",
            platform: draft.platform,
            title: draft.title,
            body: draft.body,
            utmLink: draft.utmLink,
            scheduledFor: draft.scheduledFor,
          }),
        });
        if (res.ok) {
          const payload = (await res.json().catch(() => null)) as { url?: unknown } | null;
          draft.status = "published";
          if (typeof payload?.url === "string" && payload.url.startsWith("https://")) {
            draft.publishedUrl = payload.url;
          }
          published++;
        }
      } catch {
        // Keep as draft_ready for safe retry
      }
    }
    return `Dispatched ${published}/${pendingDrafts.length} posts via GROWTH_PUBLISH_WEBHOOK_URL.`;
  }

  return `Organized ${pendingDrafts.length} drafts on the publishing calendar (awaiting optional GROWTH_PUBLISH_WEBHOOK_URL connector or manual publish).`;
}

async function runCommercialAgent(rt: GlobalGrowthRuntime): Promise<string> {
  const metrics = getAnalyticsSummary();
  const aiSpend = getAiSpendSummary();

  const data = await callGeminiJsonWithTimeout<{
    recommendations: {
      category: "outreach" | "partnership" | "conversion";
      title: string;
      details: string;
    }[];
  }>(
    "You are an ethical SaaS growth advisor for ATSForge. Base advice strictly on the real metrics provided — never fabricate stats or suggest unsolicited mass messaging. Write in English.",
    `Real metrics snapshot: visits=${metrics.totalVisits}, freeUsers=${metrics.freeUsersCount}, checkoutsInitiated=${metrics.checkoutsInitiated}, paidSales=${metrics.totalSalesCount}, grossRevenueUsd=${metrics.grossRevenueUsd}, conversionPct=${metrics.conversionRatePct}, aiCostUsd=${aiSpend.totalUsd}. Produce 3 concrete, ethical recommendations (1 outreach response template, 1 partnership lead idea, 1 conversion improvement).`,
    {
      type: Type.OBJECT,
      properties: {
        recommendations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              title: { type: Type.STRING },
              details: { type: Type.STRING },
            },
            required: ["category", "title", "details"],
          },
        },
      },
      required: ["recommendations"],
    },
  );

  const now = new Date().toISOString();
  let added = 0;
  for (const rec of data.recommendations.slice(0, 3)) {
    const category: GrowthCommercialRec["category"] =
      rec.category === "partnership" || rec.category === "conversion" ? rec.category : "outreach";
    rt.commercialRecommendations.unshift({
      id: `rec_${Date.now().toString(36)}_${added}`,
      category,
      title: rec.title,
      details: rec.details,
      createdAt: now,
    });
    added++;
  }
  return `Generated ${added} commercial & conversion recommendations from live funnel data.`;
}

async function runAnalyticsAgent(): Promise<string> {
  const metrics = getAnalyticsSummary();
  const spend = getAiSpendSummary();
  const netUsd = Number(
    (metrics.grossRevenueUsd - metrics.stripeFeesUsd - spend.totalUsd).toFixed(2),
  );
  return `Snapshot recorded: ${metrics.totalVisits} visits, ${metrics.freeUsersCount} free users, ${metrics.totalSalesCount} sales ($${metrics.grossRevenueUsd} gross, $${netUsd} est. net, $${spend.totalUsd} AI spend).`;
}

export async function runGrowthAgent(agent: GrowthAgentId): Promise<AgentRunLog> {
  const rt = getRuntime();
  loadGrowthState(rt);

  if (rt.runningAgents.has(agent)) {
    const skipped: AgentRunLog = {
      id: `log_${Date.now().toString(36)}_skip`,
      agent,
      status: "skipped",
      summary: "Skipped overlapping run (agent already active).",
      durationMs: 0,
      createdAt: new Date().toISOString(),
    };
    return skipped;
  }

  rt.runningAgents.add(agent);
  const start = Date.now();
  try {
    let summary: string;
    switch (agent) {
      case "market_research":
        summary = await runMarketResearchAgent(rt);
        break;
      case "content_production":
        summary = await runContentProductionAgent(rt);
        break;
      case "distribution":
        summary = await runDistributionAgent(rt);
        break;
      case "commercial":
        summary = await runCommercialAgent(rt);
        break;
      case "analytics":
        summary = await runAnalyticsAgent();
        break;
    }

    const now = Date.now();
    const intervalMs = rt.schedules[agent].intervalMinutes * 60 * 1000;
    rt.schedules[agent].lastRunAt = new Date(now).toISOString();
    rt.schedules[agent].nextRunAt = new Date(now + intervalMs).toISOString();

    const durationMs = now - start;
    appendLog(rt, agent, "success", summary, durationMs);
    saveGrowthState(rt);
    return rt.logs[0]!;
  } catch (err) {
    const durationMs = Date.now() - start;
    const msg = err instanceof Error ? err.message : String(err);
    appendLog(rt, agent, "error", msg, durationMs);
    recordOperationalError(`growth:${agent}`, msg);
    saveGrowthState(rt);
    return rt.logs[0]!;
  } finally {
    rt.runningAgents.delete(agent);
  }
}

export async function runDueGrowthAgents(): Promise<AgentRunLog[]> {
  const rt = getRuntime();
  loadGrowthState(rt);
  if (rt.status !== "running") return [];

  const now = Date.now();
  const agents: GrowthAgentId[] = [
    "analytics",
    "market_research",
    "content_production",
    "distribution",
    "commercial",
  ];
  const results: AgentRunLog[] = [];

  for (const agent of agents) {
    const sched = rt.schedules[agent];
    const lastMs = sched.lastRunAt ? Date.parse(sched.lastRunAt) : 0;
    const due = !lastMs || now - lastMs >= sched.intervalMinutes * 60 * 1000;
    if (due) {
      results.push(await runGrowthAgent(agent));
    }
  }
  return results;
}

function ensureSchedulerTimer(rt: GlobalGrowthRuntime): void {
  if (rt.timer) return;
  rt.timer = setInterval(
    () => {
      if (rt.status === "running") {
        void runDueGrowthAgents();
      }
    },
    5 * 60 * 1000,
  ); // check due agents every 5 minutes
  if (typeof rt.timer.unref === "function") {
    rt.timer.unref();
  }
}

export function setAutomationStatus(next: AutomationStatus): AutomationStatus {
  const rt = getRuntime();
  loadGrowthState(rt);
  rt.status = next;
  if (next === "running") {
    const now = Date.now();
    for (const agent of Object.keys(rt.schedules) as GrowthAgentId[]) {
      if (!rt.schedules[agent].nextRunAt) {
        rt.schedules[agent].nextRunAt = new Date(
          now + rt.schedules[agent].intervalMinutes * 60 * 1000,
        ).toISOString();
      }
    }
    ensureSchedulerTimer(rt);
  } else if (next === "stopped" && rt.timer) {
    clearInterval(rt.timer);
    rt.timer = undefined;
  }
  appendLog(rt, "analytics", "success", `Automation status changed to ${next.toUpperCase()}.`, 0);
  saveGrowthState(rt);
  return rt.status;
}

export function getGrowthEngineSnapshot() {
  const rt = getRuntime();
  loadGrowthState(rt);
  return {
    status: rt.status,
    schedules: rt.schedules,
    opportunities: rt.opportunities,
    contentItems: rt.contentItems,
    commercialRecommendations: rt.commercialRecommendations,
    logs: rt.logs,
    connectors: {
      publishWebhookConfigured: Boolean(
        process.env["GROWTH_PUBLISH_WEBHOOK_URL"]?.trim().startsWith("https://"),
      ),
      cronSecretConfigured: Boolean(process.env["CRON_SECRET"]?.trim()),
    },
  };
}

export function clearGrowthEngineForTest(): void {
  const rt = getRuntime();
  if (rt.timer) {
    clearInterval(rt.timer);
    rt.timer = undefined;
  }
  rt.status = "paused";
  rt.schedules = defaultSchedules();
  rt.opportunities = [];
  rt.contentItems = [];
  rt.contentHashes = [];
  rt.commercialRecommendations = [];
  rt.logs = [];
  rt.runningAgents.clear();
  rt.loaded = true;
}
