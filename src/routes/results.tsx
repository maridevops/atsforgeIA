import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Download, Loader2, Lock, RefreshCw } from "lucide-react";
import { SiteHeader } from "@/components/atsforge/SiteHeader";
import { ResumeView } from "@/components/atsforge/ResumeView";
import { DEMO_MODE, hasAccess, TIERS, type PremiumResult, type TierId } from "@/lib/atsforge";
import { runGeneration } from "@/lib/generate-client";
import { loadSession, saveSession, type SessionData } from "@/lib/session";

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

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

function Results() {
  const [session, setSession] = useState<SessionData | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("resume");
  const [premiumBusy, setPremiumBusy] = useState(false);
  const [premiumError, setPremiumError] = useState<string | null>(null);
  const owned: TierId = DEMO_MODE ? "interview_ready" : "free";

  useEffect(() => setSession(loadSession()), []);

  const current = TABS.find((t) => t.id === tab) ?? TABS[0]!;
  const unlocked = hasAccess(owned, current.tier);

  async function loadPremium(s: SessionData) {
    setPremiumBusy(true); setPremiumError(null);
    try {
      const premium = await runGeneration<PremiumResult>({ ...s.input, part: "premium" });
      const next = { ...s, premium };
      saveSession(next); setSession(next);
    } catch (e) {
      setPremiumError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setPremiumBusy(false);
    }
  }

  useEffect(() => {
    if (session && !session.premium && tab !== "resume" && unlocked && !premiumBusy && !premiumError) void loadPremium(session);
  }, [session, tab, unlocked]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session === undefined) return <div className="min-h-screen bg-muted"><SiteHeader /></div>;
  if (session === null)
    return (
      <div className="min-h-screen bg-muted"><SiteHeader />
        <main className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-2xl font-bold text-foreground">No results yet</h1>
          <p className="mt-2 text-muted-foreground">Start by adding your resume.</p>
          <Link to="/builder" className="mt-6 inline-block rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">Build my resume</Link>
        </main>
      </div>
    );

  const { free, premium } = session;
  const score = Math.max(0, Math.min(100, Math.round(free.atsScore)));
  const scoreColor = score >= 75 ? "bg-success" : score >= 50 ? "bg-warning" : "bg-destructive";

  return (
    <div className="min-h-screen bg-muted">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-10">
        {DEMO_MODE && <p className="mb-4 rounded-md border border-primary/30 bg-primary-soft px-3 py-2 text-xs text-accent-foreground">Demo mode: all paid packs are unlocked for testing.</p>}
        <div role="tablist" className="flex gap-1 overflow-x-auto rounded-lg border bg-card p-1">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`flex shrink-0 items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium ${tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {!hasAccess(owned, t.tier) && <Lock className="size-3.5" />}{t.label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "resume" && (
            <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
              <aside className="space-y-4">
                <div className="rounded-xl border bg-card p-5 shadow-card">
                  <p className="text-sm font-medium text-muted-foreground">ATS Compatibility Score</p>
                  <p className="mt-1 text-5xl font-extrabold tracking-tight text-foreground">{score}<span className="text-xl text-muted-foreground">/100</span></p>
                  <div className="mt-3 h-2.5 rounded-full bg-secondary"><div className={`h-full rounded-full ${scoreColor}`} style={{ width: `${score}%` }} /></div>
                </div>
                <div className="rounded-xl border bg-card p-5 shadow-card">
                  <p className="text-sm font-semibold text-foreground">Keyword gaps found</p>
                  <ul className="mt-3 space-y-2">{free.missingKeywords.slice(0, 3).map((k) => <li key={k} className="rounded-md bg-primary-soft px-3 py-1.5 text-sm text-accent-foreground">{k}</li>)}</ul>
                  <p className="mt-3 text-xs text-muted-foreground">Your rewritten resume already works these in.</p>
                </div>
                <button onClick={() => window.print()} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                  <Download className="size-4" /> Download ATS-Friendly PDF
                </button>
                <p className="text-center text-xs text-muted-foreground">Choose "Save as PDF" in the print dialog.</p>
              </aside>
              <ResumeView resume={free.resume} />
            </div>
          )}
          {tab !== "resume" && (
            unlocked ? (
              premium ? <PremiumTab tab={tab} premium={premium} /> : (
                <div className="rounded-xl border bg-card p-12 text-center shadow-card">
                  {premiumError ? (
                    <>
                      <p className="text-sm text-destructive">{premiumError}</p>
                      <button onClick={() => loadPremium(session)} className="mt-4 inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm"><RefreshCw className="size-4" />Try again</button>
                    </>
                  ) : (
                    <p className="inline-flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" />Building your career kit… this takes about a minute.</p>
                  )}
                </div>
              )
            ) : <LockedTab tier={current.tier} />
          )}
        </div>
      </main>
    </div>
  );
}

function Card({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-6 shadow-card">
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-semibold text-foreground">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

function PremiumTab({ tab, premium }: { tab: Tab; premium: PremiumResult }) {
  const btn = "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted";
  if (tab === "cover")
    return (
      <div className="space-y-6">
        <Card title="Cover Letter" action={<button className={btn} onClick={() => navigator.clipboard.writeText(premium.coverLetter)}>Copy</button>}>
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{premium.coverLetter}</p>
        </Card>
        <Card title="LinkedIn Headline"><p className="text-sm font-medium text-foreground">{premium.linkedin.headline}</p></Card>
        <Card title="LinkedIn About" action={<button className={btn} onClick={() => navigator.clipboard.writeText(premium.linkedin.about)}>Copy</button>}>
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{premium.linkedin.about}</p>
        </Card>
      </div>
    );
  if (tab === "portfolio")
    return (
      <Card title="Your portfolio website" action={<button className={btn} onClick={() => download("index.html", premium.portfolioHtml, "text/html")}><Download className="size-3.5" />Download index.html</button>}>
        <iframe title="Portfolio preview" sandbox="allow-scripts" srcDoc={premium.portfolioHtml} className="h-[720px] w-full rounded-lg border" />
        <p className="mt-3 text-xs text-muted-foreground">Drag the file into Netlify Drop or Vercel to publish it instantly.</p>
      </Card>
    );
  return (
    <div className="space-y-6">
      <Card title={`Interview questions (${premium.interviewPrep.questions.length})`}>
        <ol className="space-y-4">
          {premium.interviewPrep.questions.map((q, i) => (
            <li key={i} className="rounded-lg border p-4">
              <p className="font-medium text-foreground">{i + 1}. {q.question}</p>
              <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{q.starAnswer}</p>
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Recruiter outreach messages">
        <div className="space-y-3">{premium.interviewPrep.coldEmails.map((m, i) => <p key={i} className="whitespace-pre-line rounded-lg bg-muted p-4 text-sm text-foreground">{m}</p>)}</div>
      </Card>
    </div>
  );
}

function LockedTab({ tier }: { tier: TierId }) {
  const t = TIERS.find((x) => x.id === tier);
  return (
    <div className="relative overflow-hidden rounded-xl border bg-card shadow-card">
      <div aria-hidden className="pointer-events-none select-none space-y-3 p-8 blur-sm">
        {Array.from({ length: 12 }, (_, i) => <div key={i} className="h-3 rounded bg-secondary" style={{ width: `${60 + ((i * 17) % 40)}%` }} />)}
      </div>
      <div className="absolute inset-0 grid place-items-center bg-background/40 p-4">
        <div className="max-w-sm rounded-xl border bg-card p-6 text-center shadow-card">
          <Lock className="mx-auto size-6 text-primary" />
          <h3 className="mt-3 text-lg font-bold text-foreground">Unlock {t?.name} Pack — ${t?.price}</h3>
          <p className="mt-1 text-sm text-muted-foreground">One-time payment. {t?.features.slice(1).join(" · ")}</p>
          <button disabled className="mt-5 w-full rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground opacity-60">Checkout coming soon</button>
        </div>
      </div>
    </div>
  );
}
