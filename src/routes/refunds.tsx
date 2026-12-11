import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/atsforge/SiteHeader";

export const Route = createFileRoute("/refunds")({
  head: () => ({
    meta: [
      { title: "Refund Policy — ATSForge" },
      { name: "description", content: "Refund policy for ATSForge one-time career packs." },
    ],
  }),
  component: RefundsPage,
});

function RefundsPage() {
  const supportEmail = import.meta.env["VITE_SUPPORT_EMAIL"] || "support@atsforge.app";
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Refund Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Effective date: December 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-base font-semibold text-foreground">1. Try Free Before Buying</h2>
            <p className="mt-2">
              ATSForge includes a free ATS score, keyword diagnosis, and rewritten PDF resume so you
              can evaluate quality before purchasing any paid pack.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">2. Eligible Refund Cases</h2>
            <p className="mt-2">
              Because paid packs unlock instant, custom AI-generated digital goods, refunds are
              granted within 7 days of purchase for: (a) accidental duplicate charges, or (b)
              verified technical errors where purchased materials failed to generate and could not
              be delivered.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-foreground">3. How to Request a Refund</h2>
            <p className="mt-2">
              Email{" "}
              <a href={`mailto:${supportEmail}`} className="text-primary underline">
                {supportEmail}
              </a>{" "}
              with the email address used at Stripe Checkout and your receipt ID. Approved refunds
              are issued back to the original payment method through Stripe and automatically revoke
              access to the refunded pack.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
