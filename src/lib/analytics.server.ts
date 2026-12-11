import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { PaidTierId } from "./atsforge";
import { redactSensitiveText } from "./security.server";

export interface SaleRecord {
  id: string; // checkoutSessionId
  paymentIntentId?: string | undefined;
  sessionId: string;
  tier: PaidTierId;
  amountUsd: number;
  stripeFeeUsd: number;
  status: "paid" | "refunded";
  createdAt: string;
  refundedAt?: string | undefined;
}

export interface VisitRecord {
  path: string;
  source: string;
  campaign: string;
  createdAt: string;
}

export interface ErrorLogEntry {
  id: string;
  route: string;
  message: string;
  createdAt: string;
}

interface PersistedAnalytics {
  visits: VisitRecord[];
  freeUsers: string[];
  freeGenerations: number;
  paidGenerations: number;
  checkoutsInitiated: number;
  sales: SaleRecord[];
  errors: ErrorLogEntry[];
}

interface GlobalAnalyticsState extends PersistedAnalytics {
  loaded: boolean;
}

const GLOBAL_KEY = "__atsforge_analytics_state__";

const TIER_PRICE_USD: Record<PaidTierId, number> = {
  job_hunter: 12,
  pro_portfolio: 24,
  interview_ready: 35,
};

function getGlobalState(): GlobalAnalyticsState {
  const g = globalThis as unknown as Record<string, GlobalAnalyticsState | undefined>;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      visits: [],
      freeUsers: [],
      freeGenerations: 0,
      paidGenerations: 0,
      checkoutsInitiated: 0,
      sales: [],
      errors: [],
      loaded: false,
    };
  }
  return g[GLOBAL_KEY]!;
}

function getAnalyticsFilePath(): string {
  const customDir = process.env["ATSFORGE_DATA_DIR"]?.trim();
  const baseDir = customDir ? path.resolve(customDir) : os.tmpdir();
  return path.join(baseDir, "atsforge-analytics.json");
}

function loadAnalytics(state: GlobalAnalyticsState): void {
  if (state.loaded) return;
  state.loaded = true;
  try {
    const filePath = getAnalyticsFilePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedAnalytics>;
    if (Array.isArray(parsed.visits)) state.visits = parsed.visits.slice(-5000);
    if (Array.isArray(parsed.freeUsers)) state.freeUsers = parsed.freeUsers.slice(-5000);
    if (typeof parsed.freeGenerations === "number") state.freeGenerations = parsed.freeGenerations;
    if (typeof parsed.paidGenerations === "number") state.paidGenerations = parsed.paidGenerations;
    if (typeof parsed.checkoutsInitiated === "number") {
      state.checkoutsInitiated = parsed.checkoutsInitiated;
    }
    if (Array.isArray(parsed.sales)) state.sales = parsed.sales;
    if (Array.isArray(parsed.errors)) state.errors = parsed.errors.slice(-200);
  } catch {
    // Graceful memory fallback
  }
}

function saveAnalytics(state: GlobalAnalyticsState): void {
  try {
    const filePath = getAnalyticsFilePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const payload: PersistedAnalytics = {
      visits: state.visits.slice(-5000),
      freeUsers: state.freeUsers.slice(-5000),
      freeGenerations: state.freeGenerations,
      paidGenerations: state.paidGenerations,
      checkoutsInitiated: state.checkoutsInitiated,
      sales: state.sales,
      errors: state.errors.slice(-200),
    };
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch {
    // Ignore read-only fs errors
  }
}

export function estimateStripeFeeUsd(amountUsd: number): number {
  return Number((amountUsd * 0.029 + 0.3).toFixed(2));
}

export function recordVisit(pathName: string, source: string, campaign: string): void {
  const state = getGlobalState();
  loadAnalytics(state);
  state.visits.push({
    path: pathName.slice(0, 120),
    source: (source || "direct").slice(0, 80),
    campaign: (campaign || "none").slice(0, 80),
    createdAt: new Date().toISOString(),
  });
  if (state.visits.length > 5000) state.visits.shift();
  saveAnalytics(state);
}

export function recordGenerationEvent(kind: "free" | "paid", sessionId?: string): void {
  const state = getGlobalState();
  loadAnalytics(state);
  if (kind === "free") {
    state.freeGenerations += 1;
    if (sessionId && !state.freeUsers.includes(sessionId)) {
      state.freeUsers.push(sessionId);
    }
  } else {
    state.paidGenerations += 1;
  }
  saveAnalytics(state);
}

export function recordCheckoutInitiated(): void {
  const state = getGlobalState();
  loadAnalytics(state);
  state.checkoutsInitiated += 1;
  saveAnalytics(state);
}

export function recordVerifiedSale(params: {
  checkoutSessionId: string;
  paymentIntentId?: string | undefined;
  sessionId: string;
  tier: PaidTierId;
  amountCents?: number | null | undefined;
}): void {
  const state = getGlobalState();
  loadAnalytics(state);
  const existing = state.sales.find(
    (s) =>
      s.id === params.checkoutSessionId ||
      (params.paymentIntentId && s.paymentIntentId === params.paymentIntentId),
  );
  if (existing) return;

  const amountUsd =
    typeof params.amountCents === "number" && params.amountCents > 0
      ? Number((params.amountCents / 100).toFixed(2))
      : TIER_PRICE_USD[params.tier];

  state.sales.push({
    id: params.checkoutSessionId,
    paymentIntentId: params.paymentIntentId,
    sessionId: params.sessionId,
    tier: params.tier,
    amountUsd,
    stripeFeeUsd: estimateStripeFeeUsd(amountUsd),
    status: "paid",
    createdAt: new Date().toISOString(),
  });
  saveAnalytics(state);
}

export function markSaleRefunded(paymentIntentId: string): SaleRecord | null {
  const state = getGlobalState();
  loadAnalytics(state);
  const sale = state.sales.find(
    (s) => s.paymentIntentId === paymentIntentId || s.id === paymentIntentId,
  );
  if (!sale) return null;
  sale.status = "refunded";
  sale.refundedAt = new Date().toISOString();
  saveAnalytics(state);
  return sale;
}

export function recordOperationalError(route: string, message: string): void {
  const state = getGlobalState();
  loadAnalytics(state);
  state.errors.push({
    id: `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    route: route.slice(0, 80),
    message: redactSensitiveText(message).slice(0, 280),
    createdAt: new Date().toISOString(),
  });
  if (state.errors.length > 200) state.errors.shift();
  saveAnalytics(state);
}

export function getAnalyticsSummary() {
  const state = getGlobalState();
  loadAnalytics(state);
  const today = new Date().toISOString().slice(0, 10);

  const paidSales = state.sales.filter((s) => s.status === "paid");
  const refundedSales = state.sales.filter((s) => s.status === "refunded");
  const todaySales = paidSales.filter((s) => s.createdAt.startsWith(today));

  const grossRevenueUsd = Number(paidSales.reduce((acc, s) => acc + s.amountUsd, 0).toFixed(2));
  const todayRevenueUsd = Number(todaySales.reduce((acc, s) => acc + s.amountUsd, 0).toFixed(2));
  const stripeFeesUsd = Number(paidSales.reduce((acc, s) => acc + s.stripeFeeUsd, 0).toFixed(2));

  const payingCustomers = new Set(paidSales.map((s) => s.sessionId)).size;
  const freeUsersCount = Math.max(state.freeUsers.length, state.freeGenerations > 0 ? 1 : 0);
  const conversionRatePct =
    freeUsersCount > 0 ? Number(((payingCustomers / freeUsersCount) * 100).toFixed(2)) : 0;

  const sourceCounts = new Map<string, number>();
  const campaignCounts = new Map<string, number>();
  for (const v of state.visits) {
    sourceCounts.set(v.source, (sourceCounts.get(v.source) ?? 0) + 1);
    if (v.campaign && v.campaign !== "none") {
      campaignCounts.set(v.campaign, (campaignCounts.get(v.campaign) ?? 0) + 1);
    }
  }

  const trafficSources = Array.from(sourceCounts.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const campaigns = Array.from(campaignCounts.entries())
    .map(([campaign, visits]) => ({ campaign, visits }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 10);

  return {
    grossRevenueUsd,
    todayRevenueUsd,
    todaySalesCount: todaySales.length,
    totalSalesCount: paidSales.length,
    refundedCount: refundedSales.length,
    stripeFeesUsd,
    freeUsersCount,
    freeGenerations: state.freeGenerations,
    paidGenerations: state.paidGenerations,
    payingCustomers,
    checkoutsInitiated: state.checkoutsInitiated,
    conversionRatePct,
    totalVisits: state.visits.length,
    trafficSources,
    campaigns,
    recentSales: state.sales.slice(-20).reverse(),
    recentErrors: state.errors.slice(-25).reverse(),
  };
}

export function clearAnalyticsForTest(): void {
  const state = getGlobalState();
  state.visits = [];
  state.freeUsers = [];
  state.freeGenerations = 0;
  state.paidGenerations = 0;
  state.checkoutsInitiated = 0;
  state.sales = [];
  state.errors = [];
  state.loaded = true;
}
