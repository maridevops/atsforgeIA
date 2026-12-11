import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { TIERS } from "@/lib/atsforge";

export function Pricing() {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
      {TIERS.map((t) => {
        const featured = t.id === "pro_portfolio";
        return (
          <div key={t.id} className={`flex flex-col rounded-xl border bg-card p-6 shadow-card ${featured ? "border-primary ring-2 ring-primary/20" : ""}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-foreground">{t.name}</h3>
              {featured && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-accent-foreground">Most popular</span>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{t.tagline}</p>
            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight text-foreground">${t.price}</span>
              <span className="rounded border px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {t.price === 0 ? "Free forever" : "One-time"}
              </span>
            </div>
            <ul className="mt-6 flex-1 space-y-2.5 text-sm">
              {t.features.map((f) => (
                <li key={f} className="flex gap-2 text-foreground"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{f}</li>
              ))}
            </ul>
            <Link to="/builder" className={`mt-6 rounded-md px-4 py-2.5 text-center text-sm font-medium ${featured ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border hover:bg-muted"}`}>
              {t.price === 0 ? "Start free" : "Start free, upgrade later"}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
