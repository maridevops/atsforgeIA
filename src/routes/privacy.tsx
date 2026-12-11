import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/atsforge/SiteHeader";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — ATSForge" },
      { name: "description", content: "How ATSForge handles your resume data and payments." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  const supportEmail = import.meta.env["VITE_SUPPORT_EMAIL"] || "support@atsforge.app";
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Effective date: December 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-base font-semibold text-foreground">1. Data You Provide</h2>
            <p className="mt-2">
              Resume text, career details, and job descriptions you enter are sent over HTTPS to our
              server solely to generate your ATS analysis and career kit via the Google Gemini API.
              Your generated results are stored locally in your browser so you can edit, copy, and
              download them.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">2. Payment Information</h2>
            <p className="mt-2">
              All card details and billing data are processed directly by Stripe. ATSForge never
              sees or stores your credit card number. We store only anonymous session unlock records
              and Stripe transaction identifiers required to verify purchases and prevent duplicate
              charges.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">3. Cookies & Analytics</h2>
            <p className="mt-2">
              When you purchase a pack, ATSForge sets an encrypted, HTTP-only entitlement cookie so
              your unlocked tier remains accessible across refreshes. We also record aggregate,
              non-personally-identifying visit and UTM campaign metrics to measure product
              performance.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">4. Data Sharing & Deletion</h2>
            <p className="mt-2">
              We never sell your resume or personal data to third parties. To request deletion of
              session entitlement records or ask privacy questions, contact{" "}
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
