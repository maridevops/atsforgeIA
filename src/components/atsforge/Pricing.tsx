import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, CheckCircle2, Loader2 } from "lucide-react";
import { hasAccess, isPaidTier, TIERS, type PaidTierId, type TierId } from "@/lib/atsforge";
import { AlreadyOwnedError, fetchEntitlements, startCheckout } from "@/lib/checkout-client";
import { getOrCreateSessionId } from "@/lib/session";

export function Pricing() {
  const [busyTier, setBusyTier] = useState<PaidTierId | null>(null);
  const [ownedTier, setOwnedTier] = useState<TierId>("free");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sid = getOrCreateSessionId();
    if (!sid) return;
    let cancelled = false;
    void fetchEntitlements(sid).then((res) => {
      if (!cancelled) setOwnedTier(res.tier);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleUpgrade(tier: PaidTierId) {
    setBusyTier(tier);
    setError(null);
    try {
      await startCheckout(tier);
      setBusyTier(null);
    } catch (e) {
      if (e instanceof AlreadyOwnedError) {
        setOwnedTier(e.ownedTier);
        setBusyTier(null);
        return;
      }
      setError(e instanceof Error ? e.message : "Unable to start checkout. Please try again.");
      setBusyTier(null);
    }
  }

  return (
    <div>
      {error && (
        <p
          role="alert"
          className="mb-5 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-center text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {TIERS.map((t) => {
          const featured = t.id === "pro_portfolio";
          const isPaid = isPaidTier(t.id);
          const isBusy = busyTier === t.id;
          const alreadyUnlocked = isPaid && hasAccess(ownedTier, t.id);

          return (
            <div
              key={t.id}
              className={`flex flex-col rounded-xl border bg-card p-6 shadow-card ${featured ? "border-primary ring-2 ring-primary/20" : ""}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">{t.name}</h3>
                {featured && (
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-accent-foreground">
                    Most popular
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{t.tagline}</p>
              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold tracking-tight text-foreground">
                  ${t.price}
                </span>
                <span className="rounded border px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {t.price === 0 ? "Free forever" : "One-time USD"}
                </span>
              </div>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {t.features.map((f) => (
                  <li key={f} className="flex gap-2 text-foreground">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    {f}
                  </li>
                ))}
              </ul>
              {isPaid ? (
                alreadyUnlocked ? (
                  <Link
                    to="/results"
                    className="mt-6 inline-flex items-center justify-center gap-1.5 rounded-md border border-success/40 bg-success/10 px-4 py-2.5 text-center text-sm font-medium text-foreground hover:bg-success/15"
                  >
                    <CheckCircle2 className="size-4 text-success" />
                    Unlocked — Open results
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={busyTier !== null}
                    onClick={() => void handleUpgrade(t.id as PaidTierId)}
                    className={`mt-6 inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-center text-sm font-medium disabled:opacity-60 ${
                      featured
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : "border hover:bg-muted"
                    }`}
                  >
                    {isBusy && <Loader2 className="size-4 animate-spin" />}
                    {isBusy ? "Redirecting to Stripe…" : `Unlock ${t.name} — $${t.price}`}
                  </button>
                )
              ) : (
                <Link
                  to="/builder"
                  className="mt-6 rounded-md border px-4 py-2.5 text-center text-sm font-medium hover:bg-muted"
                >
                  Start free
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
