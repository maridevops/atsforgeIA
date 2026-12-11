import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  FileText,
  Gauge,
  Globe,
  HelpCircle,
  Lock,
  Mail,
  MessageSquareText,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/atsforge/SiteHeader";
import { Pricing } from "@/components/atsforge/Pricing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ATSForge — Free ATS Resume Checker, Rewrite & Career Kit" },
      {
        name: "description",
        content:
          "Get a free ATS compatibility score, missing keyword analysis, and rewritten PDF resume in under 2 minutes. One-time USD upgrades for cover letter, portfolio site, and STAR interview prep.",
      },
      { property: "og:title", content: "ATSForge — Beat ATS Filters With a Tailored Resume" },
      {
        property: "og:description",
        content:
          "Free ATS resume score + keyword rewrite. One-time USD career kits with zero subscriptions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  {
    icon: Gauge,
    title: "Instant ATS Compatibility Score",
    body: "Benchmark your current resume against a specific job description and uncover the exact 3 keywords recruiters and parsers look for.",
  },
  {
    icon: ScanSearch,
    title: "Truthful, Keyword-Matched Rewrite",
    body: "Single-column layout with strong action verbs and crisp bullet points grounded strictly in your real experience — never fabricated.",
  },
  {
    icon: Globe,
    title: "Deploy-Ready Portfolio Website",
    body: "Generate a clean, responsive single-file HTML5 portfolio tailored to your background, ready to host on Netlify or Vercel in seconds.",
  },
  {
    icon: MessageSquareText,
    title: "15 STAR Answers & Outreach Kit",
    body: "Prepare for behavioral interviews with 15 role-specific STAR responses plus 3 concise recruiter outreach messages.",
  },
];

const STEPS = [
  {
    step: "1",
    title: "Paste your resume & target job",
    body: "Upload text or fill in structured fields, paste the job description you want to apply for, and choose Executive, Technical, or Creative tone.",
  },
  {
    step: "2",
    title: "Get your free ATS score & PDF",
    body: "Within seconds, review your 0–100 ATS score, top 3 missing keywords, and a clean single-column rewritten resume ready to save as a text-selectable PDF.",
  },
  {
    step: "3",
    title: "Unlock only what you need",
    body: "Need a tailored cover letter, LinkedIn refresh, web portfolio, or STAR interview guide? Pay once in USD via Stripe — higher packs automatically include all lower packs.",
  },
];

const COMPARISON_ROWS: {
  feature: string;
  free: boolean;
  jobHunter: boolean;
  proPortfolio: boolean;
  interviewReady: boolean;
}[] = [
  {
    feature: "0–100 ATS Compatibility Score",
    free: true,
    jobHunter: true,
    proPortfolio: true,
    interviewReady: true,
  },
  {
    feature: "Top 3 Missing Keywords Diagnosis",
    free: true,
    jobHunter: true,
    proPortfolio: true,
    interviewReady: true,
  },
  {
    feature: "ATS-Optimized Single-Column PDF Resume",
    free: true,
    jobHunter: true,
    proPortfolio: true,
    interviewReady: true,
  },
  {
    feature: "Tailored Cover Letter (Copy & .txt Download)",
    free: false,
    jobHunter: true,
    proPortfolio: true,
    interviewReady: true,
  },
  {
    feature: "LinkedIn Headline & About Rewrite",
    free: false,
    jobHunter: true,
    proPortfolio: true,
    interviewReady: true,
  },
  {
    feature: "Personal Portfolio Website (index.html Download)",
    free: false,
    jobHunter: false,
    proPortfolio: true,
    interviewReady: true,
  },
  {
    feature: "15 Role-Specific STAR Interview Answers",
    free: false,
    jobHunter: false,
    proPortfolio: false,
    interviewReady: true,
  },
  {
    feature: "3 Recruiter Cold-Outreach Messages",
    free: false,
    jobHunter: false,
    proPortfolio: false,
    interviewReady: true,
  },
];

const FAQS = [
  {
    q: "What do I get completely for free?",
    a: "Without creating an account or entering a card, you receive your 0–100 ATS compatibility score, top 3 missing keywords from your target job description, and a full single-column rewritten resume ready to export as a text-selectable PDF.",
  },
  {
    q: "Does ATSForge invent jobs, degrees, or fake experience?",
    a: "No. ATSForge is strictly instructed to work exclusively from the career facts you provide — organizing, tightening, and aligning your real achievements with the language of the job description without fabricating employers, dates, or credentials.",
  },
  {
    q: "Are the paid packs recurring subscriptions?",
    a: "Never. Every paid pack ($12 Job Hunter, $24 Pro Portfolio, $35 Interview Ready) is a single one-time payment in USD processed securely by Stripe. Higher tiers automatically unlock every pack below them.",
  },
  {
    q: "How and when do I receive my purchased materials?",
    a: "Immediately after Stripe confirms your payment, you are redirected back to your Results dashboard where your unlocked tabs open automatically. You can copy or download your Cover Letter, LinkedIn text, index.html portfolio, and Interview Prep guide right away.",
  },
  {
    q: "What if I clear my browser or switch devices after paying?",
    a: "Use the 'Recover Access' option on the Results page with your Stripe checkout email or receipt session ID. Our server verifies your paid Stripe transaction directly and restores your unlocked packs.",
  },
  {
    q: "What is your refund policy?",
    a: "Because career kits are generated on demand by AI immediately upon unlock, refunds are evaluated for duplicate charges or verified technical delivery failures. See our Refund Policy page for full details.",
  },
];

function Index() {
  const supportEmail = import.meta.env["VITE_SUPPORT_EMAIL"] || "support@atsforge.app";

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        {/* Hero */}
        <section
          className="relative overflow-hidden"
          style={{ backgroundImage: "var(--gradient-hero)" }}
        >
          <div className="mx-auto max-w-4xl px-4 pb-20 pt-20 text-center md:pt-24">
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3.5 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="size-3.5 text-primary" />
              Free ATS score + rewritten PDF in under 2 minutes
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl md:text-6xl">
              Stop Getting Filtered Out by ATS.
              <br />
              <span className="text-primary">Tailor Your Resume in Seconds.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
              Most resumes fail automated screening because of missing role keywords and dense
              formatting. Paste your resume and a job description to see your ATS score, fix keyword
              gaps, and download an ATS-safe PDF for free — then unlock your cover letter, portfolio
              site, and STAR interview prep with a single one-time payment.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/builder"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-card hover:bg-primary/90 sm:w-auto sm:text-base"
              >
                Analyze My Resume Free <ArrowRight className="size-4" />
              </Link>
              <a
                href="#pricing"
                className="inline-flex w-full items-center justify-center rounded-lg border bg-card px-6 py-3.5 text-sm font-medium text-foreground hover:bg-muted sm:w-auto sm:text-base"
              >
                See One-Time Pricing
              </a>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" /> No sign-up required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" /> No recurring subscriptions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-primary" /> Secure Stripe checkout
              </span>
            </div>
          </div>
        </section>

        {/* Parser compatibility bar */}
        <section className="border-y bg-muted py-5">
          <p className="px-4 text-center text-sm text-muted-foreground">
            Formatted as a clean, text-selectable single-column resume for{" "}
            <span className="font-semibold text-foreground">Greenhouse</span>,{" "}
            <span className="font-semibold text-foreground">Lever</span>,{" "}
            <span className="font-semibold text-foreground">Workday</span>, and{" "}
            <span className="font-semibold text-foreground">Taleo</span>.
          </p>
        </section>

        {/* Interactive-style honest example preview */}
        <section className="mx-auto max-w-6xl px-4 py-16 md:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              See exactly what you receive
            </h2>
            <p className="mt-2 text-muted-foreground">
              Example output illustrating how ATSForge diagnoses keyword gaps and sharpens vague
              resume bullets without inventing experience.
            </p>
          </div>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border bg-card p-6 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Example ATS Diagnosis
              </p>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-foreground">64</span>
                <span className="text-sm text-muted-foreground">/ 100 initial match</span>
              </div>
              <div className="mt-3 h-2.5 rounded-full bg-secondary">
                <div className="h-full w-[64%] rounded-full bg-warning" />
              </div>
              <p className="mt-5 text-xs font-semibold text-foreground">
                3 Missing Job Keywords Identified
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {["CI/CD Pipelines", "Stakeholder Alignment", "SQL Analytics"].map((kw) => (
                  <span
                    key={kw}
                    className="rounded-md bg-primary-soft px-2.5 py-1 text-xs font-medium text-accent-foreground"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-xl border bg-card p-6 shadow-card lg:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Example Bullet Transformation
                </p>
                <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  <FileText className="size-3" /> Single-column ATS PDF
                </span>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4">
                  <p className="text-xs font-semibold text-destructive">Before (Generic)</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    &ldquo;Responsible for helping with product launches and working with engineers
                    to fix bugs and report metrics.&rdquo;
                  </p>
                </div>
                <div className="rounded-lg border border-success/30 bg-success/5 p-4">
                  <p className="text-xs font-semibold text-foreground">After (ATS-Optimized)</p>
                  <p className="mt-2 text-sm text-foreground">
                    &ldquo;Led cross-functional product launches with engineering and analytics
                    teams, prioritizing defect triage and reporting weekly KPIs via SQL
                    dashboards.&rdquo;
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Every rewrite stays grounded in your real roles and accomplishments — no made-up
                employers or credentials.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="border-y bg-muted/60 py-16 md:py-20">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-bold tracking-tight text-foreground">
              From raw resume to complete career kit in 3 steps
            </h2>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {STEPS.map((item) => (
                <div key={item.step} className="rounded-xl border bg-card p-6 shadow-card">
                  <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:grid-cols-2 md:py-20 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-6 shadow-card">
              <f.icon className="size-6 text-primary" />
              <h3 className="mt-4 font-semibold text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 pb-16">
          <h2 className="text-center text-3xl font-bold tracking-tight text-foreground">
            Simple, one-time USD pricing
          </h2>
          <p className="mt-2 text-center text-muted-foreground">
            Start with the free ATS resume. Upgrade only if you want the extra career materials —
            pay once, no subscriptions.
          </p>
          <div className="mt-10">
            <Pricing />
          </div>

          {/* Comparison Table */}
          <div className="mt-12 overflow-x-auto rounded-xl border bg-card shadow-card">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-muted/60">
                  <th className="px-4 py-3.5 font-semibold text-foreground">Included features</th>
                  <th className="px-4 py-3.5 text-center font-semibold text-foreground">
                    Free ($0)
                  </th>
                  <th className="px-4 py-3.5 text-center font-semibold text-foreground">
                    Job Hunter ($12)
                  </th>
                  <th className="px-4 py-3.5 text-center font-semibold text-primary">
                    Pro Portfolio ($24)
                  </th>
                  <th className="px-4 py-3.5 text-center font-semibold text-foreground">
                    Interview Ready ($35)
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="border-b last:border-b-0">
                    <td className="px-4 py-3 text-foreground">{row.feature}</td>
                    {[row.free, row.jobHunter, row.proPortfolio, row.interviewReady].map(
                      (included, idx) => (
                        <td key={idx} className="px-4 py-3 text-center">
                          {included ? (
                            <Check className="mx-auto size-4 text-primary" />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t bg-muted/50 py-16 md:py-20">
          <div className="mx-auto max-w-4xl px-4">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                <HelpCircle className="size-4" /> Frequently Asked Questions
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                Everything you need to know
              </h2>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {FAQS.map((item) => (
                <div key={item.q} className="rounded-xl border bg-card p-5 shadow-card">
                  <h3 className="font-semibold text-foreground">{item.q}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Support & Final CTA */}
        <section className="mx-auto max-w-5xl px-4 py-16 text-center md:py-20">
          <div className="rounded-2xl border bg-card p-8 shadow-card md:p-12">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Ready to see how ATS parsers score your resume?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
              Run your free ATS check now — zero account creation, instant results, and text
              selectable PDF export included.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/builder"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-card hover:bg-primary/90"
              >
                Build My Free ATS Resume <ArrowRight className="size-4" />
              </Link>
              <a
                href={`mailto:${supportEmail}`}
                className="inline-flex items-center gap-2 rounded-lg border px-5 py-3 text-sm font-medium text-foreground hover:bg-muted"
              >
                <Mail className="size-4 text-muted-foreground" /> Contact Support
              </a>
            </div>
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5" /> Payments processed securely by Stripe • Instant digital
              delivery
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
