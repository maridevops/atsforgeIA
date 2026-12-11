import type { PaidTierId, TierId } from "./atsforge";
import { getOrCreateSessionId } from "./session";

export interface EntitlementsResponse {
  sessionId: string | null;
  tier: TierId;
  unlockedTiers: TierId[];
}

export class AlreadyOwnedError extends Error {
  readonly ownedTier: TierId;
  constructor(message: string, ownedTier: TierId) {
    super(message);
    this.name = "AlreadyOwnedError";
    this.ownedTier = ownedTier;
  }
}

function isSafeStripeCheckoutUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function startCheckout(tier: PaidTierId): Promise<void> {
  const sessionId = getOrCreateSessionId();
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ tier, sessionId }),
  });

  const payload = (await res.json().catch(() => null)) as {
    checkoutUrl?: unknown;
    error?: unknown;
    alreadyOwned?: unknown;
    tier?: unknown;
  } | null;

  if (res.status === 409 && payload?.alreadyOwned) {
    const ownedTier = typeof payload.tier === "string" ? (payload.tier as TierId) : tier;
    throw new AlreadyOwnedError(
      typeof payload.error === "string" ? payload.error : "You already own this pack.",
      ownedTier,
    );
  }

  if (!res.ok) {
    const msg =
      typeof payload?.error === "string" && payload.error
        ? payload.error
        : "Unable to start Stripe checkout. Please try again.";
    throw new Error(msg);
  }

  const checkoutUrl = payload?.checkoutUrl;
  if (typeof checkoutUrl !== "string" || !isSafeStripeCheckoutUrl(checkoutUrl)) {
    throw new Error("Invalid checkout link returned by Stripe.");
  }

  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  if (isInIframe) {
    const a = document.createElement("a");
    a.href = checkoutUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  window.location.assign(checkoutUrl);
}

export async function fetchEntitlements(
  sessionId: string,
  stripeSessionId?: string | null,
): Promise<EntitlementsResponse> {
  const params = new URLSearchParams();
  if (sessionId) params.set("sessionId", sessionId);
  if (stripeSessionId) params.set("stripeSessionId", stripeSessionId);
  const query = params.toString() ? `?${params.toString()}` : "";

  const res = await fetch(`/api/entitlements${query}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) {
    return { sessionId: sessionId || null, tier: "free", unlockedTiers: ["free"] };
  }
  const data = (await res.json()) as EntitlementsResponse;
  return data;
}
