import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, Download, KeyRound, Loader2, Lock, RefreshCw, Unlock } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/atsforge/SiteHeader";
import { ResumeView } from "@/components/atsforge/ResumeView";
import {
  hasAccess,
  isPaidTier,
  TIERS,
  type InterviewReadyResult,
  type JobHunterResult,
  type PaidTierId,
  type PartialPremiumResult,
  type ProPortfolioResult,
  type TierId,
} from "@/lib/atsforge";
import { AlreadyOwnedError, fetchEntitlements, startCheckout } from "@/lib/checkout-client";
import { useDemoUnlock } from "@/lib/demo-mode";
import { runGeneration } from "@/lib/generate-client";
import { getOrCreateSessionId, loadSession, saveSession, type SessionData } from "@/lib/session";

export const Route = createFileRoute("/results")({
  head: () => ({
    meta: [
      { title: "Your results — ATSForge" },
      { name: "description", content: "Your ATS score, optimized resume and career kit." },
      { property: "og:title", content: "Your results — ATSForge" },
      { property: "og:description", content: "Your ATS score, optimized resume and career kit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Results,
});

type Tab = "resume" | "cover" | "portfolio" | "interview";
const TABS: { id: Tab; label: string; tier: TierId }[] = [
  { id: "resume", label: "ATS Resume", tier: "free" },
  { id: "cover", label: "Cover Letter & LinkedIn", tier: "job_hunter" },
  { id: "portfolio", label: "Web Portfolio", tier: "pro_portfolio" },
  { id: "interview", label: "Interview Prep", tier: "interview_ready" },
];

function tabForTier(tier: TierId): Tab {
  switch (tier) {
    case "job_hunter":
      return "cover";
    case "pro_portfolio":
      return "portfolio";
    case "interview_ready":
      return "interview";
    default:
      return "resume";
  }
}

function hasTabData(tab: Exclude<Tab, "resume">, premium?: PartialPremiumResult): boolean {
  if (!premium) return false;
  if (tab === "cover") return Boolean(premium.coverLetter && premium.linkedin);
  if (tab === "portfolio") return Boolean(premium.portfolioHtml);
  return Boolean(premium.interviewPrep);
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function Results() {
  const [session, setSession] = useState<SessionData | null | undefined>(undefined);
  const [sessionId, setSessionId] = useState<string>("");
  const [tab, setTab] = useState<Tab>("resume");
  const [verifiedTier, setVerifiedTier] = useState<TierId>("free");
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [busyTab, setBusyTab] = useState<PaidTierId | null>(null);
  const [tabErrors, setTabErrors] = useState<Partial<Record<PaidTierId, string>>>({});

  const { demoModeEnabled, demoUnlocked, toggleDemoUnlock } = useDemoUnlock();
  const owned: TierId = demoUnlocked ? "interview_ready" : verifiedTier;

  useEffect(() => {
    const loaded = loadSession();
    const sid = loaded?.sessionId || getOrCreateSessionId();
    setSession(loaded);
    setSessionId(sid);

    const params = new URLSearchParams(window.location.search);
    const returnedFromCheckout = params.get("unlocked") === "true";
    const wasCanceled = params.get("canceled") === "true";
    const stripeSessionId = params.get("stripe_session_id");
    const returnedTierParam = params.get("tier") || "";
    const expectedTier: PaidTierId | null = isPaidTier(returnedTierParam)
      ? returnedTierParam
      : null;

    if (wasCanceled) {
      setPaymentNotice("Checkout was canceled. No payment was charged.");
      window.history.replaceState({}, "", "/results");
    }

    let cancelled = false;

    async function syncEntitlements() {
      const first = await fetchEntitlements(sid, stripeSessionId);
      if (cancelled) return;
      setVerifiedTier(first.tier);

      if (returnedFromCheckout) {
        if (expectedTier && hasAccess(first.tier, expectedTier)) {
          const tierInfo = TIERS.find((x) => x.id === first.tier);
          setPaymentNotice(`${tierInfo?.name ?? "Paid"} pack unlocked! Your assets are ready.`);
          setTab(tabForTier(expectedTier));
          window.history.replaceState({}, "", "/results");
          return;
        }

        setCheckingPayment(true);
        for (let attempt = 0; attempt < 8; attempt++) {
          await new Promise((r) => setTimeout(r, 1500));
          if (cancelled) return;
          const next = await fetchEntitlements(sid, stripeSessionId);
          if (cancelled) return;
          setVerifiedTier(next.tier);
          if (
            (expectedTier && hasAccess(next.tier, expectedTier)) ||
            (!expectedTier && next.tier !== "free")
          ) {
            const tierInfo = TIERS.find((x) => x.id === next.tier);
            setPaymentNotice(`${tierInfo?.name ?? "Paid"} pack unlocked! Your assets are ready.`);
            setTab(tabForTier(expectedTier ?? next.tier));
            setCheckingPayment(false);
            window.history.replaceState({}, "", "/results");
            return;
          }
        }
        setCheckingPayment(false);
        setPaymentNotice(
          "Payment received — confirmation is still syncing with Stripe. Refresh in a few seconds if tabs remain locked.",
        );
      }
    }

    void syncEntitlements();
    return () => {
      cancelled = true;
    };
  }, []);

  const current = TABS.find((t) => t.id === tab) ?? TABS[0]!;
  const unlocked = hasAccess(owned, current.tier);

  const loadTierAssets = useCallback(
    async (s: SessionData, tier: PaidTierId) => {
      setBusyTab(tier);
      setTabErrors((prev) => ({ ...prev, [tier]: undefined }));
      const activeSessionId = s.sessionId || sessionId || getOrCreateSessionId();
      try {
        let patch: PartialPremiumResult;
        if (tier === "job_hunter") {
          const res = await runGeneration<JobHunterResult>({
            ...s.input,
            part: "job_hunter",
            sessionId: activeSessionId,
            demo: demoUnlocked,
          });
          patch = { coverLetter: res.coverLetter, linkedin: res.linkedin };
        } else if (tier === "pro_portfolio") {
          const res = await runGeneration<ProPortfolioResult>({
            ...s.input,
            part: "pro_portfolio",
            sessionId: activeSessionId,
            demo: demoUnlocked,
          });
          patch = { portfolioHtml: res.portfolioHtml };
        } else {
          const res = await runGeneration<InterviewReadyResult>({
            ...s.input,
            part: "interview_ready",
            sessionId: activeSessionId,
            demo: demoUnlocked,
          });
          patch = { interviewPrep: res.interviewPrep };
        }

        setSession((prev) => {
          const base = prev ?? s;
          const next: SessionData = {
            ...base,
            sessionId: activeSessionId,
            premium: { ...base.premium, ...patch },
          };
          saveSession(next);
          return next;
        });
      } catch (e) {
        setTabErrors((prev) => ({
          ...prev,
          [tier]: e instanceof Error ? e.message : "Something went wrong.",
        }));
      } finally {
        setBusyTab((curr) => (curr === tier ? null : curr));
      }
    },
    [demoUnlocked, sessionId],
  );

  useEffect(() => {
    if (!session || tab === "resume" || !unlocked) return;
    if (!isPaidTier(current.tier)) return;
    const paidTier = current.tier;
    if (hasTabData(tab, session.premium)) return;
    if (busyTab === paidTier || tabErrors[paidTier]) return;
    void loadTierAssets(session, paidTier);
  }, [session, tab, unlocked, current.tier, busyTab, tabErrors, loadTierAssets]);

  if (session === undefined) {
    return (
      <div className="min-h-screen bg-muted">
        <SiteHeader />
      </div>
    );
  }

  if (session === null) {
    const ownedTierInfo = owned !== "free" ? TIERS.find((x) => x.id === owned) : null;
    return (
      <div className="flex min-h-screen flex-col bg-muted">
        <SiteHeader />
        <main className="mx-auto flex-1 max-w-md px-4 py-20 text-center">
          {checkingPayment && (
            <p className="mb-4 inline-flex items-center gap-2 rounded-md border border-primary/30 bg-primary-soft px-3 py-2 text-xs text-accent-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Confirming your Stripe payment…
            </p>
          )}
          {ownedTierInfo && (
            <p className="mb-4 inline-flex items-center gap-1.5 rounded-md border border-success/40 bg-success/10 px-3 py-2 text-xs font-medium text-foreground">
              <CheckCircle2 className="size-4 text-success" />
              {ownedTierInfo.name} Pack unlocked — build your resume to generate your assets.
            </p>
          )}
          <h1 className="text-2xl font-bold text-foreground">No results yet</h1>
          <p className="mt-2 text-muted-foreground">Start by adding your resume.</p>
          <Link
            to="/builder"
            className="mt-6 inline-block rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
          >
            Build my resume
          </Link>
          <div className="mt-10 text-left">
            <RecoverAccessCard
              sessionId={sessionId}
              onRecovered={(tier) => {
                setVerifiedTier(tier);
                setPaymentNotice("Purchase verified and access restored.");
              }}
            />
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const { free, premium } = session;
  const score = Math.max(0, Math.min(100, Math.round(free.atsScore)));
  const scoreColor = score >= 75 ? "bg-success" : score >= 50 ? "bg-warning" : "bg-destructive";
  const currentPaidTier = isPaidTier(current.tier) ? current.tier : null;
  const currentTabError = currentPaidTier ? tabErrors[currentPaidTier] : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-muted">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        {demoModeEnabled && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/30 bg-primary-soft px-3 py-2 text-xs text-accent-foreground">
            <span>
              {demoUnlocked
                ? "Demo mode active: all paid packs are unlocked for testing."
                : "Demo mode available: toggle to preview all paid packs without paying."}
            </span>
            <button
              type="button"
              onClick={toggleDemoUnlock}
              className="inline-flex items-center gap-1.5 rounded border border-primary/30 bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Unlock className="size-3" />
              {demoUnlocked ? "Lock Paid Tiers" : "Demo Mode: Unlock All Tiers"}
            </button>
          </div>
        )}

        {checkingPayment && (
          <div className="mb-4 flex items-center gap-2 rounded-md border border-primary/30 bg-primary-soft px-3 py-2 text-xs text-accent-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            Confirming your payment with Stripe…
          </div>
        )}

        {paymentNotice && !checkingPayment && (
          <div className="mb-4 flex items-center gap-2 rounded-md border border-success/40 bg-card px-3 py-2 text-xs font-medium text-foreground shadow-card">
            <CheckCircle2 className="size-4 text-success" />
            <span>{paymentNotice}</span>
          </div>
        )}

        <div role="tablist" className="flex gap-1 overflow-x-auto rounded-lg border bg-card p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium ${
                tab === t.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {!hasAccess(owned, t.tier) && <Lock className="size-3.5" />}
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "resume" && (
            <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
              <aside className="space-y-4">
                <div className="rounded-xl border bg-card p-5 shadow-card">
                  <p className="text-sm font-medium text-muted-foreground">
                    ATS Compatibility Score
                  </p>
                  <p className="mt-1 text-5xl font-extrabold tracking-tight text-foreground">
                    {score}
                    <span className="text-xl text-muted-foreground">/100</span>
                  </p>
                  <div className="mt-3 h-2.5 rounded-full bg-secondary">
                    <div
                      className={`h-full rounded-full ${scoreColor}`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-5 shadow-card">
                  <p className="text-sm font-semibold text-foreground">Keyword gaps found</p>
                  <ul className="mt-3 space-y-2">
                    {free.missingKeywords.slice(0, 3).map((k) => (
                      <li
                        key={k}
                        className="rounded-md bg-primary-soft px-3 py-1.5 text-sm text-accent-foreground"
                      >
                        {k}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Your rewritten resume already works these in.
                  </p>
                </div>
                <button
                  onClick={() => window.print()}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Download className="size-4" /> Download ATS-Friendly PDF
                </button>
                <p className="text-center text-xs text-muted-foreground">
                  Choose &quot;Save as PDF&quot; in the print dialog.
                </p>
              </aside>
              <ResumeView resume={free.resume} />
            </div>
          )}

          {tab !== "resume" &&
            (unlocked ? (
              hasTabData(tab, premium) && premium ? (
                <PremiumTab tab={tab} premium={premium} />
              ) : (
                <div className="rounded-xl border bg-card p-12 text-center shadow-card">
                  {currentTabError && currentPaidTier ? (
                    <>
                      <p className="text-sm text-destructive">{currentTabError}</p>
                      <button
                        onClick={() => void loadTierAssets(session, currentPaidTier)}
                        className="mt-4 inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm hover:bg-muted"
                      >
                        <RefreshCw className="size-4" />
                        Try again
                      </button>
                    </>
                  ) : (
                    <p className="inline-flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" />
                      Generating your {current.label.toLowerCase()}… this takes a few seconds.
                    </p>
                  )}
                </div>
              )
            ) : (
              currentPaidTier && (
                <div className="space-y-4">
                  <LockedTab
                    tier={currentPaidTier}
                    onAlreadyOwned={(ownedTier) => setVerifiedTier(ownedTier)}
                  />
                  <RecoverAccessCard
                    sessionId={sessionId}
                    onRecovered={(tier) => {
                      setVerifiedTier(tier);
                      setPaymentNotice("Purchase verified and access restored.");
                    }}
                  />
                </div>
              )
            ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function RecoverAccessCard({
  sessionId,
  onRecovered,
}: {
  sessionId: string;
  onRecovered: (tier: TierId) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    const body = trimmed.startsWith("cs_")
      ? { sessionId: sessionId || getOrCreateSessionId(), stripeSessionId: trimmed }
      : { sessionId: sessionId || getOrCreateSessionId(), email: trimmed };

    try {
      const res = await fetch("/api/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as {
        tier?: TierId;
        error?: string;
      } | null;
      if (!res.ok || !data?.tier) {
        setError(data?.error || "Could not verify a paid purchase for those details.");
      } else {
        onRecovered(data.tier);
        setOpen(false);
        setValue("");
      }
    } catch {
      setError("Network error while verifying purchase.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border bg-card p-4 shadow-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between text-left text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <span className="inline-flex items-center gap-1.5">
          <KeyRound className="size-3.5 text-primary" />
          Already purchased? Recover access with your checkout email or Stripe receipt ID
        </span>
        <span>{open ? "Hide" : "Recover"}</span>
      </button>
      {open && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-3 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Email used at checkout or cs_... session ID"
            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
          <button
            type="submit"
            disabled={busy || !value.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
          >
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Verify &amp; Restore
          </button>
        </form>
      )}
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function Card({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-6 shadow-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function PremiumTab({
  tab,
  premium,
}: {
  tab: Exclude<Tab, "resume">;
  premium: PartialPremiumResult;
}) {
  const btn =
    "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted";
  if (tab === "cover" && premium.coverLetter && premium.linkedin) {
    const linkedinFullText = `LINKEDIN HEADLINE:\n${premium.linkedin.headline}\n\nLINKEDIN ABOUT:\n${premium.linkedin.about}`;
    return (
      <div className="space-y-6">
        <Card
          title="Cover Letter"
          action={
            <div className="flex items-center gap-2">
              <button
                className={btn}
                onClick={() => void navigator.clipboard.writeText(premium.coverLetter!)}
              >
                Copy
              </button>
              <button
                className={btn}
                onClick={() => download("cover-letter.txt", premium.coverLetter!, "text/plain")}
              >
                <Download className="size-3.5" />
                Download .txt
              </button>
            </div>
          }
        >
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
            {premium.coverLetter}
          </p>
        </Card>
        <Card title="LinkedIn Headline">
          <p className="text-sm font-medium text-foreground">{premium.linkedin.headline}</p>
        </Card>
        <Card
          title="LinkedIn About"
          action={
            <div className="flex items-center gap-2">
              <button
                className={btn}
                onClick={() => void navigator.clipboard.writeText(premium.linkedin!.about)}
              >
                Copy
              </button>
              <button
                className={btn}
                onClick={() => download("linkedin-profile.txt", linkedinFullText, "text/plain")}
              >
                <Download className="size-3.5" />
                Download .txt
              </button>
            </div>
          }
        >
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
            {premium.linkedin.about}
          </p>
        </Card>
      </div>
    );
  }
  if (tab === "portfolio" && premium.portfolioHtml) {
    return (
      <Card
        title="Your portfolio website"
        action={
          <button
            className={btn}
            onClick={() => download("index.html", premium.portfolioHtml!, "text/html")}
          >
            <Download className="size-3.5" />
            Download index.html
          </button>
        }
      >
        <iframe
          title="Portfolio preview"
          sandbox="allow-scripts"
          srcDoc={premium.portfolioHtml}
          className="h-[720px] w-full rounded-lg border"
        />
        <p className="mt-3 text-xs text-muted-foreground">
          Drag the file into Netlify Drop or Vercel to publish it instantly.
        </p>
      </Card>
    );
  }
  if (tab === "interview" && premium.interviewPrep) {
    const interviewExport = [
      "INTERVIEW PREPARATION (STAR METHOD)\n",
      ...premium.interviewPrep.questions.map(
        (q, i) => `${i + 1}. ${q.question}\n${q.starAnswer}\n`,
      ),
      "\nRECRUITER OUTREACH MESSAGES\n",
      ...premium.interviewPrep.coldEmails.map((m, i) => `--- Message ${i + 1} ---\n${m}\n`),
    ].join("\n");

    return (
      <div className="space-y-6">
        <Card
          title={`Interview questions (${premium.interviewPrep.questions.length})`}
          action={
            <button
              className={btn}
              onClick={() => download("interview-prep-kit.txt", interviewExport, "text/plain")}
            >
              <Download className="size-3.5" />
              Download Guide (.txt)
            </button>
          }
        >
          <ol className="space-y-4">
            {premium.interviewPrep.questions.map((q, i) => (
              <li key={i} className="rounded-lg border p-4">
                <p className="font-medium text-foreground">
                  {i + 1}. {q.question}
                </p>
                <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                  {q.starAnswer}
                </p>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Recruiter outreach messages">
          <div className="space-y-3">
            {premium.interviewPrep.coldEmails.map((m, i) => (
              <p
                key={i}
                className="whitespace-pre-line rounded-lg bg-muted p-4 text-sm text-foreground"
              >
                {m}
              </p>
            ))}
          </div>
        </Card>
      </div>
    );
  }
  return null;
}

function LockedTab({
  tier,
  onAlreadyOwned,
}: {
  tier: PaidTierId;
  onAlreadyOwned: (ownedTier: TierId) => void;
}) {
  const t = TIERS.find((x) => x.id === tier);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCheckout() {
    setBusy(true);
    setError(null);
    try {
      await startCheckout(tier);
      setBusy(false);
    } catch (e) {
      if (e instanceof AlreadyOwnedError) {
        onAlreadyOwned(e.ownedTier);
        setBusy(false);
        return;
      }
      setError(e instanceof Error ? e.message : "Unable to start checkout. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="relative overflow-hidden rounded-xl border bg-card shadow-card">
      <div aria-hidden className="pointer-events-none select-none space-y-3 p-8 blur-sm">
        {Array.from({ length: 12 }, (_, i) => (
          <div
            key={i}
            className="h-3 rounded bg-secondary"
            style={{ width: `${60 + ((i * 17) % 40)}%` }}
          />
        ))}
      </div>
      <div className="absolute inset-0 grid place-items-center bg-background/40 p-4">
        <div className="max-w-sm rounded-xl border bg-card p-6 text-center shadow-card">
          <Lock className="mx-auto size-6 text-primary" />
          <h3 className="mt-3 text-lg font-bold text-foreground">
            Unlock {t?.name} Pack — ${t?.price}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            One-time USD payment. {t?.features.slice(1).join(" · ")}
          </p>
          {error && (
            <p role="alert" className="mt-3 text-xs text-destructive">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCheckout()}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            {busy ? "Redirecting to Stripe…" : `Unlock ${t?.name} — $${t?.price}`}
          </button>
        </div>
      </div>
    </div>
  );
}
