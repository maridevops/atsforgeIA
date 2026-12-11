import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/atsforge/SiteHeader";
import { Pricing } from "@/components/atsforge/Pricing";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — ATSForge" },
      {
        name: "description",
        content:
          "Free ATS resume. One-time packs from $12 for cover letter, portfolio and interview prep.",
      },
      { property: "og:title", content: "Pricing — ATSForge" },
      { property: "og:description", content: "Free ATS resume. One-time packs from $12." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-20">
        <h1 className="text-center text-4xl font-bold tracking-tight text-foreground">
          Pay once. Get hired.
        </h1>
        <p className="mt-2 text-center text-muted-foreground">
          Every paid pack is a one-time payment and includes the packs below it.
        </p>
        <div className="mt-12">
          <Pricing />
        </div>
      </main>
      <SiteFooter />
    </div>
  ),
});
