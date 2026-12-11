import { Link } from "@tanstack/react-router";
import { FileCheck2 } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2 font-bold tracking-tight text-foreground">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FileCheck2 className="size-4" />
          </span>
          ATSForge
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link to="/pricing" className="hidden text-muted-foreground hover:text-foreground sm:block">Pricing</Link>
          <Link to="/builder" className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary/90">
            Build my resume
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t py-8 text-center text-sm text-muted-foreground">
      © {new Date().getFullYear()} ATSForge. One-time payments. No subscriptions.
    </footer>
  );
}
