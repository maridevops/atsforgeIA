import { describe, expect, it } from "vitest";
import { hasAccess, TIERS } from "@/lib/atsforge";

describe("tier access", () => {
  it("prices are one-time $0 / $12 / $24 / $35", () => {
    expect(TIERS.map((t) => t.price)).toEqual([0, 12, 24, 35]);
  });
  it("higher packs include lower packs", () => {
    expect(hasAccess("interview_ready", "pro_portfolio")).toBe(true);
    expect(hasAccess("job_hunter", "pro_portfolio")).toBe(false);
    expect(hasAccess("free", "job_hunter")).toBe(false);
  });
});
