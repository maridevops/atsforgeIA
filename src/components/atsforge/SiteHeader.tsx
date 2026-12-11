import { Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { FileCheck2, Unlock } from "lucide-react";
import { useDemoUnlock } from "@/lib/demo-mode";

const TRACKED_PREFIX = "atsforge:tracked:";

function useTrackPageVisit() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const path = window.location.pathname || "/";
    if (path.startsWith("/admin")) return;
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get("utm_source");
    const utmCampaign = params.get("utm_campaign");

    let source = utmSource || "";
    if (!source && document.referrer) {
      try {
        const refHost = new URL(document.referrer).hostname;
        if (refHost && refHost !== window.location.hostname) {
          source = refHost;
        }
      } catch {
        // Ignore malformed referrer
      }
    }

    const dedupeKey = `${TRACKED_PREFIX}${path}:${source || "direct"}:${utmCampaign || "none"}`;
    try {
      if (window.sessionStorage.getItem(dedupeKey)) return;
      window.sessionStorage.setItem(dedupeKey, "1");
    } catch {
      // Ignore storage errors
    }

    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path,
        source: source || "direct",
        campaign: utmCampaign || "none",
      }),
    }).catch(() => {});
  }, []);
}

export function SiteHeader() {
  const { demoModeEnabled, demoUnlocked, toggleDemoUnlock } = useDemoUnlock();
  useTrackPageVisit();

  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex items-center gap-2 font-bold tracking-tight text-foreground">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FileCheck2 className="size-4" />
          </span>
          ATSForge
        </Link>
        <nav className="flex items-center gap-3 text-sm sm:gap-5">
          {demoModeEnabled && (
            <button
              type="button"
              onClick={toggleDemoUnlock}
              aria-pressed={demoUnlocked}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                demoUnlocked
                  ? "border-primary/40 bg-primary-soft text-accent-foreground"
                  : "border-border bg-muted/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              <Unlock className="size-3.5" />
              <span>
                {demoUnlocked ? "Demo Mode: All Tiers Unlocked" : "Demo Mode: Unlock All Tiers"}
              </span>
            </button>
          )}
          <Link
            to="/pricing"
            className="hidden text-muted-foreground hover:text-foreground sm:block"
          >
            Pricing
          </Link>
          <Link
            to="/results"
            className="hidden text-muted-foreground hover:text-foreground md:block"
          >
            My Results
          </Link>
          <Link
            to="/builder"
            className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary/90"
          >
            Free ATS Check
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const supportEmail = import.meta.env["VITE_SUPPORT_EMAIL"] || "support@atsforge.app";

  return (
    <footer className="border-t bg-card py-10 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-foreground">ATSForge</p>
          <p className="mt-1 text-xs">
            © {new Date().getFullYear()} ATSForge. One-time USD payments via Stripe. No
            subscriptions.
          </p>
        </div>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <Link to="/builder" className="hover:text-foreground">
            Free ATS Analyzer
          </Link>
          <Link to="/pricing" className="hover:text-foreground">
            Pricing
          </Link>
          <Link to="/results" className="hover:text-foreground">
            Recover Access
          </Link>
          <Link to="/terms" className="hover:text-foreground">
            Terms
          </Link>
          <Link to="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <Link to="/refunds" className="hover:text-foreground">
            Refund Policy
          </Link>
          <a href={`mailto:${supportEmail}`} className="hover:text-foreground">
            Support
          </a>
        </nav>
      </div>
    </footer>
  );
}
