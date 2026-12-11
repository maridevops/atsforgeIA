import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Bot,
  Check,
  Copy,
  DollarSign,
  Lock,
  LogOut,
  Megaphone,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import {
  buildUtmUrl,
  COMMERCIAL_POSTS,
  EDUCATIONAL_POSTS,
  FIRST_TEN_CUSTOMERS_STRATEGY,
  FREE_CHANNELS,
  PARTNER_TEMPLATES,
  SEO_ARTICLES,
  SEVEN_DAY_CALENDAR,
  VIDEO_SCRIPTS,
} from "@/lib/launch-campaign";

type GrowthAgentId =
  "market_research" | "content_production" | "distribution" | "commercial" | "analytics";

type AutomationStatus = "running" | "paused" | "stopped";

interface AdminOverviewData {
  analytics: {
    grossRevenueUsd: number;
    todayRevenueUsd: number;
    todaySalesCount: number;
    totalSalesCount: number;
    refundedCount: number;
    stripeFeesUsd: number;
    freeUsersCount: number;
    freeGenerations: number;
    paidGenerations: number;
    payingCustomers: number;
    checkoutsInitiated: number;
    conversionRatePct: number;
    totalVisits: number;
    trafficSources: { source: string; count: number }[];
    campaigns: { campaign: string; visits: number }[];
    recentSales: {
      id: string;
      tier: string;
      amountUsd: number;
      stripeFeeUsd: number;
      status: "paid" | "refunded";
      createdAt: string;
    }[];
    recentErrors: {
      id: string;
      route: string;
      message: string;
      createdAt: string;
    }[];
  };
  aiSpend: {
    todayUsd: number;
    totalUsd: number;
    capUsd: number;
    todayRequests: number;
    totalRequests: number;
  };
  netRevenueUsd: number;
  system: {
    stripeMode: "test" | "live" | "unconfigured" | "custom";
    stripeWebhookConfigured: boolean;
    stripePricesConfigured: {
      job_hunter: boolean;
      pro_portfolio: boolean;
      interview_ready: boolean;
    };
    geminiConfigured: boolean;
    geminiModel: string;
    appUrl: string;
    demoMode: boolean;
  };
  growth: {
    status: AutomationStatus;
    schedules: Record<
      GrowthAgentId,
      { intervalMinutes: number; lastRunAt: string | null; nextRunAt: string | null }
    >;
    opportunities: {
      id: string;
      topic: string;
      channel: string;
      painPoint: string;
      angle: string;
      createdAt: string;
    }[];
    contentItems: {
      id: string;
      platform: string;
      title: string;
      body: string;
      utmLink: string;
      status: "draft_ready" | "published";
      publishedUrl?: string;
      scheduledFor: string;
      createdAt: string;
    }[];
    commercialRecommendations: {
      id: string;
      category: string;
      title: string;
      details: string;
      createdAt: string;
    }[];
    logs: {
      id: string;
      agent: GrowthAgentId;
      status: "success" | "skipped" | "error";
      summary: string;
      durationMs: number;
      createdAt: string;
    }[];
    connectors: {
      publishWebhookConfigured: boolean;
      cronSecretConfigured: boolean;
    };
  };
}

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Owner Console | ATSForge" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminDashboardPage,
});

const AGENT_LABELS: Record<GrowthAgentId, string> = {
  market_research: "Market Research Agent",
  content_production: "Content Production Agent",
  distribution: "Distribution Agent",
  commercial: "Commercial & Conversion Agent",
  analytics: "Analytics Agent",
};

function formatUsd(value: number, decimals = 2): string {
  return `$${value.toFixed(decimals)}`;
}

function formatTime(iso: string | null): string {
  if (!iso) return "Never";
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
    >
      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : label}
    </button>
  );
}

function AdminDashboardPage() {
  // Admin bearer token lives strictly in React memory — never persisted to localStorage/sessionStorage.
  const [token, setToken] = useState<string | null>(null);
  const [setupInfo, setSetupInfo] = useState<{
    needsSetup: boolean;
    configuredViaEnv: boolean;
  } | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "growth" | "campaign">("overview");
  const [campaignSection, setCampaignSection] = useState<
    "commercial" | "educational" | "videos" | "seo" | "partners" | "calendar"
  >("commercial");

  useEffect(() => {
    void fetch("/api/admin/auth", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { needsSetup: boolean; configuredViaEnv: boolean }) => {
        setSetupInfo({
          needsSetup: Boolean(data.needsSetup),
          configuredViaEnv: Boolean(data.configuredViaEnv),
        });
      })
      .catch(() => {
        setSetupInfo({ needsSetup: false, configuredViaEnv: false });
      });
  }, []);

  const fetchOverview = useCallback(async (authToken: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: "no-store",
      });
      if (res.status === 401) {
        setToken(null);
        setOverview(null);
        setAuthError("Session expired. Please sign in again.");
        return;
      }
      if (!res.ok) {
        throw new Error("Failed to load overview metrics.");
      }
      const data = (await res.json()) as AdminOverviewData;
      setOverview(data);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void fetchOverview(token);
    }
  }, [token, fetchOverview]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const isClaim = Boolean(setupInfo?.needsSetup);
    if (isClaim && password !== confirmPassword) {
      setAuthError("Passwords do not match.");
      return;
    }

    setAuthBusy(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isClaim ? "claim" : "login",
          password,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? "Authentication failed.");
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setSetupInfo((prev) => (prev ? { ...prev, needsSetup: false } : prev));
      setToken(data.token);
    } catch {
      setAuthError("Network error while authenticating.");
    } finally {
      setAuthBusy(false);
    }
  };

  const runGrowthCommand = async (
    action: "start" | "pause" | "stop" | "run_now",
    agent?: GrowthAgentId | "all",
  ) => {
    if (!token) return;
    const busyKey = `${action}:${agent ?? ""}`;
    setActionBusy(busyKey);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/growth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, agent }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        results?: { agent: string; status: string; summary: string }[];
      };
      if (!res.ok) {
        setStatusMessage(data.error ?? "Growth engine command failed.");
      } else if (data.results && data.results.length > 0) {
        setStatusMessage(data.results.map((r) => `[${r.agent}] ${r.summary}`).join(" • "));
      } else {
        setStatusMessage(`Growth automation set to ${action.toUpperCase()}.`);
      }
      await fetchOverview(token);
    } catch {
      setStatusMessage("Network error while communicating with Growth Engine.");
    } finally {
      setActionBusy(null);
    }
  };

  if (!token) {
    const isClaim = Boolean(setupInfo?.needsSetup);
    return (
      <div className="min-h-screen bg-background px-4 py-16 text-foreground">
        <div className="mx-auto max-w-md rounded-xl border bg-card p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Lock className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold">ATSForge Owner Console</h1>
              <p className="text-xs text-muted-foreground">
                {isClaim
                  ? "First-run setup: create your owner passcode (10+ characters)."
                  : "Protected revenue, analytics, and Growth Engine console."}
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                {isClaim ? "Create Owner Passcode" : "Owner Passcode"}
              </label>
              <input
                type="password"
                required
                minLength={isClaim ? 10 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isClaim ? "Minimum 10 characters" : "Enter owner passcode"}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {isClaim && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Confirm Owner Passcode
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            )}

            {authError && (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy || setupInfo === null}
              className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {authBusy ? "Verifying..." : isClaim ? "Claim Owner Access" : "Unlock Owner Console"}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">
              ← Back to ATSForge
            </Link>
            <span>
              {setupInfo?.configuredViaEnv
                ? "Managed via ADMIN_PASSCODE secret"
                : "Secured with scrypt + HMAC"}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const baseUrl =
    overview?.system.appUrl ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-sm font-bold text-foreground hover:text-primary">
              ATSForge
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="text-sm font-semibold">Owner Console</span>
            {overview && (
              <span
                className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
                  overview.system.stripeMode === "live"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-700"
                }`}
              >
                Stripe: {overview.system.stripeMode.toUpperCase()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchOverview(token)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setToken(null);
                setOverview(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-3.5" />
              Lock
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl gap-1 px-4">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === "overview"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <BarChart3 className="size-4" />
            Revenue & Funnel
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("growth")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === "growth"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bot className="size-4" />
            Growth Engine
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("campaign")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === "campaign"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Megaphone className="size-4" />
            Launch Campaign Kit
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {statusMessage && (
          <div className="mb-5 flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3 text-xs text-foreground">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-muted-foreground hover:text-foreground"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === "overview" && overview && (
          <div className="space-y-6">
            {/* Primary Financial & Funnel KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Gross Revenue (USD)</span>
                  <DollarSign className="size-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-bold">
                  {formatUsd(overview.analytics.grossRevenueUsd)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Today: {formatUsd(overview.analytics.todayRevenueUsd)} (
                  {overview.analytics.todaySalesCount} sales)
                </p>
              </div>

              <div className="rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Estimated Net Revenue</span>
                  <TrendingUp className="size-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-bold">{formatUsd(overview.netRevenueUsd)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Stripe fees: {formatUsd(overview.analytics.stripeFeesUsd)} • AI:{" "}
                  {formatUsd(overview.aiSpend.totalUsd, 4)}
                </p>
              </div>

              <div className="rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Free → Paid Conversion</span>
                  <Users className="size-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-bold">{overview.analytics.conversionRatePct}%</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {overview.analytics.payingCustomers} paying / {overview.analytics.freeUsersCount}{" "}
                  free users
                </p>
              </div>

              <div className="rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Traffic & Checkouts</span>
                  <Activity className="size-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-bold">{overview.analytics.totalVisits} visits</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {overview.analytics.checkoutsInitiated} checkouts •{" "}
                  {overview.analytics.totalSalesCount} paid • {overview.analytics.refundedCount}{" "}
                  refunded
                </p>
              </div>
            </div>

            {/* Operational Readiness & Cost Cap */}
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border bg-card p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <ShieldCheck className="size-4 text-primary" />
                  Production Readiness
                </h2>
                <dl className="mt-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      Gemini AI ({overview.system.geminiModel})
                    </dt>
                    <dd className="font-medium">
                      {overview.system.geminiConfigured ? "Configured" : "Missing"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Stripe Mode</dt>
                    <dd className="font-medium uppercase">{overview.system.stripeMode}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Stripe Webhook Secret</dt>
                    <dd className="font-medium">
                      {overview.system.stripeWebhookConfigured ? "Configured" : "Missing"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Stripe Prices (3 Tiers)</dt>
                    <dd className="font-medium">
                      {Object.values(overview.system.stripePricesConfigured).filter(Boolean).length}
                      /3 Ready
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Demo Unlock Mode</dt>
                    <dd className="font-medium">
                      {overview.system.demoMode ? "Enabled" : "Disabled (Strict)"}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <dt className="text-muted-foreground">Daily AI Spend Cap</dt>
                    <dd className="font-medium">
                      {formatUsd(overview.aiSpend.todayUsd, 4)} /{" "}
                      {formatUsd(overview.aiSpend.capUsd)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">AI Generations (Free / Paid)</dt>
                    <dd className="font-medium">
                      {overview.analytics.freeGenerations} / {overview.analytics.paidGenerations}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-sm font-semibold">Traffic Sources (Real UTM / Referrer)</h2>
                {overview.analytics.trafficSources.length === 0 ? (
                  <p className="mt-4 text-xs text-muted-foreground">
                    No recorded visits yet. Share your UTM links from the Launch Campaign tab.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2 text-xs">
                    {overview.analytics.trafficSources.map((s) => (
                      <li
                        key={s.source}
                        className="flex items-center justify-between border-b pb-1.5 last:border-0"
                      >
                        <span className="font-medium">{s.source}</span>
                        <span className="text-muted-foreground">{s.count} visits</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-sm font-semibold">Active UTM Campaigns</h2>
                {overview.analytics.campaigns.length === 0 ? (
                  <p className="mt-4 text-xs text-muted-foreground">No UTM campaign hits yet.</p>
                ) : (
                  <ul className="mt-4 space-y-2 text-xs">
                    {overview.analytics.campaigns.map((c) => (
                      <li
                        key={c.campaign}
                        className="flex items-center justify-between border-b pb-1.5 last:border-0"
                      >
                        <span className="font-medium">{c.campaign}</span>
                        <span className="text-muted-foreground">{c.visits} visits</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Verified Sales & Error Logs */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-sm font-semibold">Verified Stripe Sales</h2>
                {overview.analytics.recentSales.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Zero verified sales recorded so far. Only real Stripe-confirmed payments appear
                    here.
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-3">Tier</th>
                          <th className="py-2 pr-3">Gross</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.analytics.recentSales.map((sale) => (
                          <tr key={sale.id} className="border-b last:border-0">
                            <td className="py-2 pr-3 font-medium">{sale.tier}</td>
                            <td className="py-2 pr-3">{formatUsd(sale.amountUsd)}</td>
                            <td className="py-2 pr-3 uppercase">{sale.status}</td>
                            <td className="py-2 text-muted-foreground">
                              {formatTime(sale.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-sm font-semibold">Operational Error Log (Redacted)</h2>
                {overview.analytics.recentErrors.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    No operational errors logged.
                  </p>
                ) : (
                  <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto text-xs">
                    {overview.analytics.recentErrors.map((err) => (
                      <li key={err.id} className="rounded-md border bg-background p-2.5">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="font-mono font-medium text-foreground">{err.route}</span>
                          <span>{formatTime(err.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-muted-foreground">{err.message}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "growth" && overview && (
          <div className="space-y-6">
            {/* Orchestrator Control Bar */}
            <div className="rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-bold">ATSForge Growth Engine</h2>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-semibold uppercase ${
                        overview.growth.status === "running"
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
                          : overview.growth.status === "paused"
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-700"
                            : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {overview.growth.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    5 autonomous agents (Market Research, Content Production, Distribution,
                    Commercial, Analytics) with deduplication, daily AI budget guardrails, and Cloud
                    Scheduler cron support.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={() => void runGrowthCommand("start")}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Play className="size-3.5" />
                    START AUTOMATION
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={() => void runGrowthCommand("pause")}
                    className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50"
                  >
                    <Pause className="size-3.5" />
                    PAUSE AUTOMATION
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={() => void runGrowthCommand("stop")}
                    className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-background px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
                  >
                    <Square className="size-3.5" />
                    STOP AUTOMATION
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={() => void runGrowthCommand("run_now", "all")}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    <Zap className="size-3.5" />
                    {actionBusy === "run_now:all" ? "RUNNING..." : "RUN NOW (ALL)"}
                  </button>
                </div>
              </div>

              {/* Agent Schedule Cards */}
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {(Object.keys(AGENT_LABELS) as GrowthAgentId[]).map((agentId) => {
                  const sched = overview.growth.schedules[agentId];
                  const isRunningThis = actionBusy === `run_now:${agentId}`;
                  return (
                    <div key={agentId} className="rounded-lg border bg-background p-3.5">
                      <p className="text-xs font-semibold">{AGENT_LABELS[agentId]}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Cadence: every {sched.intervalMinutes}m
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Last: {formatTime(sched.lastRunAt)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Next: {formatTime(sched.nextRunAt)}
                      </p>
                      <button
                        type="button"
                        disabled={actionBusy !== null}
                        onClick={() => void runGrowthCommand("run_now", agentId)}
                        className="mt-3 w-full rounded-md border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
                      >
                        {isRunningThis ? "Running..." : "RUN NOW"}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap gap-4 border-t pt-3 text-xs text-muted-foreground">
                <span>
                  External Publish Webhook:{" "}
                  <strong className="text-foreground">
                    {overview.growth.connectors.publishWebhookConfigured
                      ? "Connected (Auto-dispatch active)"
                      : "Optional (Draft-ready mode)"}
                  </strong>
                </span>
                <span>
                  External Cron Secret:{" "}
                  <strong className="text-foreground">
                    {overview.growth.connectors.cronSecretConfigured
                      ? "Configured (POST /api/growth)"
                      : "Optional (Set CRON_SECRET for Cloud Scheduler)"}
                  </strong>
                </span>
              </div>
            </div>

            {/* Generated Content Queue */}
            <div className="rounded-xl border bg-card p-5">
              <h3 className="text-sm font-semibold">
                Generated Content Queue ({overview.growth.contentItems.length})
              </h3>
              {overview.growth.contentItems.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  No agent-generated content drafts yet. Click RUN NOW on Content Production to
                  generate unique English posts with UTM links.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {overview.growth.contentItems.slice(0, 10).map((item) => (
                    <div key={item.id} className="rounded-lg border bg-background p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase text-primary">
                            {item.platform} • {item.status} • {item.scheduledFor}
                          </span>
                          <h4 className="mt-0.5 text-sm font-semibold">{item.title}</h4>
                        </div>
                        <CopyButton text={`${item.title}\n\n${item.body}\n\n${item.utmLink}`} />
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">
                        {item.body}
                      </p>
                      <p className="mt-2 truncate font-mono text-[11px] text-primary">
                        {item.utmLink}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Market Opportunities + Commercial Recs + Logs */}
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border bg-card p-5">
                <h3 className="text-sm font-semibold">
                  Market Opportunities ({overview.growth.opportunities.length})
                </h3>
                {overview.growth.opportunities.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Run Market Research Agent to discover new angles.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5 text-xs">
                    {overview.growth.opportunities.slice(0, 8).map((opp) => (
                      <li key={opp.id} className="rounded-md border bg-background p-3">
                        <p className="font-semibold">{opp.topic}</p>
                        <p className="mt-0.5 text-[11px] text-primary">{opp.channel}</p>
                        <p className="mt-1 text-muted-foreground">{opp.angle}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border bg-card p-5">
                <h3 className="text-sm font-semibold">
                  Commercial Recommendations ({overview.growth.commercialRecommendations.length})
                </h3>
                {overview.growth.commercialRecommendations.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Run Commercial Agent to analyze your live funnel metrics.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5 text-xs">
                    {overview.growth.commercialRecommendations.slice(0, 8).map((rec) => (
                      <li key={rec.id} className="rounded-md border bg-background p-3">
                        <span className="text-[10px] font-semibold uppercase text-primary">
                          {rec.category}
                        </span>
                        <p className="mt-0.5 font-semibold">{rec.title}</p>
                        <p className="mt-1 text-muted-foreground">{rec.details}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border bg-card p-5">
                <h3 className="text-sm font-semibold">
                  Agent Execution Logs ({overview.growth.logs.length})
                </h3>
                {overview.growth.logs.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">No agent runs recorded yet.</p>
                ) : (
                  <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto text-xs">
                    {overview.growth.logs.slice(0, 20).map((log) => (
                      <li key={log.id} className="rounded-md border bg-background p-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-semibold">{log.agent}</span>
                          <span className="uppercase text-muted-foreground">
                            {log.status} ({log.durationMs}ms)
                          </span>
                        </div>
                        <p className="mt-1 text-muted-foreground">{log.summary}</p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {formatTime(log.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "campaign" && (
          <div className="space-y-6">
            <div className="rounded-xl border bg-card p-5">
              <h2 className="text-base font-bold">Immediate Launch Campaign Kit (English / USD)</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Every copy-ready post, video script, SEO article, and outreach message below uses
                real UTM links pointing to <span className="font-mono">{baseUrl}/builder</span> so
                traffic and conversions automatically track in your Overview tab.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {(
                  [
                    ["commercial", `10 Commercial Posts (${COMMERCIAL_POSTS.length})`],
                    ["educational", `5 Educational Posts (${EDUCATIONAL_POSTS.length})`],
                    ["videos", `5 Faceless Video Scripts (${VIDEO_SCRIPTS.length})`],
                    ["seo", `3 SEO Articles (${SEO_ARTICLES.length})`],
                    ["partners", `5 Partner Outreach (${PARTNER_TEMPLATES.length})`],
                    ["calendar", "7-Day Calendar & Channels"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCampaignSection(key)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                      campaignSection === key
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {campaignSection === "commercial" && (
              <div className="grid gap-4 md:grid-cols-2">
                {COMMERCIAL_POSTS.map((post) => {
                  const utm = buildUtmUrl(
                    baseUrl,
                    post.utmSource,
                    post.utmMedium,
                    post.utmCampaign,
                  );
                  return (
                    <div key={post.id} className="rounded-xl border bg-card p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase text-primary">
                            {post.channel}
                          </span>
                          <h3 className="mt-0.5 text-sm font-semibold">{post.title}</h3>
                        </div>
                        <CopyButton text={`${post.title}\n\n${post.body}\n\n${utm}`} />
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">
                        {post.body}
                      </p>
                      <p className="mt-2 truncate font-mono text-[11px] text-primary">{utm}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {campaignSection === "educational" && (
              <div className="grid gap-4 md:grid-cols-2">
                {EDUCATIONAL_POSTS.map((post) => {
                  const utm = buildUtmUrl(
                    baseUrl,
                    post.utmSource,
                    post.utmMedium,
                    post.utmCampaign,
                  );
                  return (
                    <div key={post.id} className="rounded-xl border bg-card p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase text-primary">
                            {post.channel}
                          </span>
                          <h3 className="mt-0.5 text-sm font-semibold">{post.title}</h3>
                        </div>
                        <CopyButton text={`${post.title}\n\n${post.body}\n\n${utm}`} />
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">
                        {post.body}
                      </p>
                      <p className="mt-2 truncate font-mono text-[11px] text-primary">{utm}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {campaignSection === "videos" && (
              <div className="grid gap-4 md:grid-cols-2">
                {VIDEO_SCRIPTS.map((script) => {
                  const utm = buildUtmUrl(
                    baseUrl,
                    script.utmSource,
                    "faceless_video",
                    "launch_week_video",
                  );
                  const full = `TITLE: ${script.title}\nHOOK: ${script.hook}\nVISUALS: ${script.visuals}\nVOICEOVER: ${script.voiceover}\nCTA: ${script.cta}\nLINK: ${utm}`;
                  return (
                    <div key={script.id} className="rounded-xl border bg-card p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase text-primary">
                            {script.platform}
                          </span>
                          <h3 className="mt-0.5 text-sm font-semibold">{script.title}</h3>
                        </div>
                        <CopyButton text={full} />
                      </div>
                      <p className="mt-2">
                        <strong>Hook:</strong> {script.hook}
                      </p>
                      <p className="mt-1.5 text-muted-foreground">
                        <strong>Visuals:</strong> {script.visuals}
                      </p>
                      <p className="mt-1.5 text-muted-foreground">
                        <strong>Voiceover:</strong> {script.voiceover}
                      </p>
                      <p className="mt-1.5">
                        <strong>CTA:</strong> {script.cta}
                      </p>
                      <p className="mt-2 truncate font-mono text-[11px] text-primary">{utm}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {campaignSection === "seo" && (
              <div className="space-y-4">
                {SEO_ARTICLES.map((art) => {
                  const utm = buildUtmUrl(baseUrl, "seo_blog", "organic_search", art.slug);
                  const full = `# ${art.title}\n\nTarget Keyword: ${art.targetKeyword}\nMeta Description: ${art.metaDescription}\n\nOutline:\n${art.outline.map((o) => `- ${o}`).join("\n")}\n\n${art.body}\n\nFree ATS Check: ${utm}`;
                  return (
                    <div key={art.id} className="rounded-xl border bg-card p-5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[11px] text-primary">
                            Keyword: {art.targetKeyword}
                          </span>
                          <h3 className="mt-0.5 text-base font-semibold">{art.title}</h3>
                          <p className="mt-1 text-muted-foreground">{art.metaDescription}</p>
                        </div>
                        <CopyButton text={full} />
                      </div>
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
                        {art.outline.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                      <p className="mt-3 leading-relaxed text-foreground">{art.body}</p>
                      <p className="mt-2 font-mono text-[11px] text-primary">{utm}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {campaignSection === "partners" && (
              <div className="grid gap-4 md:grid-cols-2">
                {PARTNER_TEMPLATES.map((tpl) => {
                  const utm = buildUtmUrl(baseUrl, "partner_outreach", "email", tpl.id);
                  const full = `Subject: ${tpl.subject}\n\n${tpl.message}\n\nLink: ${utm}`;
                  return (
                    <div key={tpl.id} className="rounded-xl border bg-card p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase text-primary">
                            {tpl.audience}
                          </span>
                          <h3 className="mt-0.5 text-sm font-semibold">{tpl.subject}</h3>
                        </div>
                        <CopyButton text={full} />
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                        {tpl.message}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {campaignSection === "calendar" && (
              <div className="space-y-6">
                <div className="rounded-xl border bg-card p-5">
                  <h3 className="text-sm font-semibold">First 10 Paying Customers Strategy</h3>
                  <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
                    {FIRST_TEN_CUSTOMERS_STRATEGY.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border bg-card p-5">
                  <h3 className="text-sm font-semibold">7-Day Launch Calendar</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {SEVEN_DAY_CALENDAR.map((d) => (
                      <div key={d.day} className="rounded-lg border bg-background p-3.5 text-xs">
                        <span className="font-bold text-primary">Day {d.day}</span>
                        <p className="mt-0.5 font-semibold">{d.focus}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Channels: {d.channels.join(", ")}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Assets: {d.postIds.join(", ")}
                        </p>
                        <p className="mt-1.5 text-[11px] text-foreground">{d.goal}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border bg-card p-5">
                  <h3 className="text-sm font-semibold">Free Distribution Channels & Rules</h3>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {FREE_CHANNELS.map((ch) => (
                      <div
                        key={ch.channel}
                        className="rounded-lg border bg-background p-3.5 text-xs"
                      >
                        <p className="font-semibold">{ch.channel}</p>
                        <p className="mt-1 text-muted-foreground">
                          <strong>Audience:</strong> {ch.audience}
                        </p>
                        <p className="mt-1 text-muted-foreground">
                          <strong>Best Format:</strong> {ch.bestFormat}
                        </p>
                        <p className="mt-1 text-muted-foreground">
                          <strong>Community Rules:</strong> {ch.rules}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
