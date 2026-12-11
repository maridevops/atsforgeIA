import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/atsforge/SiteHeader";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — ATSForge" },
      { name: "description", content: "Terms of Service for using ATSForge." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  const supportEmail = import.meta.env["VITE_SUPPORT_EMAIL"] || "support@atsforge.app";
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Terms of Service</h1>
        <p className="mt-2 text-sm text-muted-foreground">Effective date: December 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-base font-semibold text-foreground">1. Service Description</h2>
            <p className="mt-2">
              ATSForge provides automated AI-assisted resume formatting, ATS keyword analysis, cover
              letters, LinkedIn profile copy, single-file HTML portfolios, and interview preparation
              materials. Free features are available without payment; paid packs are sold as
              one-time digital purchases in USD via Stripe.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">2. User Responsibility</h2>
            <p className="mt-2">
              You are solely responsible for reviewing and verifying all generated resumes, cover
              letters, portfolio pages, and interview answers before submitting them to employers.
              You represent that all career information you submit is truthful and accurate.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">3. No Employment Guarantee</h2>
            <p className="mt-2">
              ATSForge improves formatting and keyword alignment for Applicant Tracking Systems, but
              does not guarantee interviews, job offers, or hiring outcomes.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">4. Acceptable Use</h2>
            <p className="mt-2">
              Automated scraping, abuse of API endpoints, attempting to bypass payment verification,
              or submitting unlawful content is prohibited and may result in blocked access.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">5. Contact</h2>
            <p className="mt-2">
              Questions regarding these terms may be sent to{" "}
              <a href={`mailto:${supportEmail}`} className="text-primary underline">
                {supportEmail}
              </a>
              .
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
