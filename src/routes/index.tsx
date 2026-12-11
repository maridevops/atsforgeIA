import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Gauge, Globe, MessageSquareText, ScanSearch } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/atsforge/SiteHeader";
import { Pricing } from "@/components/atsforge/Pricing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ATSForge — Beat the ATS. Land Interviews Faster." },
      { name: "description", content: "Instant AI resume rewrite with ATS score, plus cover letter, portfolio website and interview prep." },
      { property: "og:title", content: "ATSForge — Beat the ATS. Land Interviews Faster." },
      { property: "og:description", content: "Instant AI resume rewrite with ATS score, plus cover letter, portfolio website and interview prep." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: Gauge, title: "ATS score in seconds", body: "See how parsers read your resume and the exact keywords you're missing." },
  { icon: ScanSearch, title: "Keyword-matched rewrite", body: "Action verbs, measurable impact and a single-column layout ATS systems love." },
  { icon: Globe, title: "Portfolio website", body: "A deploy-ready personal site generated from your experience." },
  { icon: MessageSquareText, title: "Interview & outreach", body: "15 STAR answers and recruiter messages tailored to the role." },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden" style={{ backgroundImage: "var(--gradient-hero)" }}>
          <div className="mx-auto max-w-4xl px-4 pb-20 pt-24 text-center">
            <span className="inline-flex rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">AI resume + career kit in under 2 minutes</span>
            <h1 className="mt-6 text-5xl font-extrabold tracking-tight text-foreground md:text-6xl">
              Beat the ATS.<br /><span className="text-primary">Land Interviews Faster.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Paste your resume and a job description. ATSForge scores it, fixes keyword gaps and rewrites it for applicant tracking systems — then builds your cover letter, portfolio site and interview prep.
            </p>
            <Link to="/builder" className="mt-8 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3.5 font-semibold text-primary-foreground shadow-card hover:bg-primary/90">
              Build My Free ATS Resume <ArrowRight className="size-4" />
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">No sign-up. No credit card.</p>
          </div>
        </section>
        <section className="border-y bg-muted py-6">
          <p className="text-center text-sm text-muted-foreground">
            Optimized for <span className="font-semibold text-foreground">Greenhouse</span>, <span className="font-semibold text-foreground">Lever</span>, <span className="font-semibold text-foreground">Workday</span> and <span className="font-semibold text-foreground">Taleo</span>.
          </p>
        </section>
        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-20 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border p-6">
              <f.icon className="size-6 text-primary" />
              <h3 className="mt-4 font-semibold text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </section>
        <section className="mx-auto max-w-6xl px-4 pb-24">
          <h2 className="text-center text-3xl font-bold tracking-tight text-foreground">Simple, one-time pricing</h2>
          <p className="mt-2 text-center text-muted-foreground">Pay once. Keep everything. No subscription.</p>
          <div className="mt-10"><Pricing /></div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
