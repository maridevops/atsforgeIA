import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  getUnlockedTiers,
  isPaidTier,
  isTierId,
  maxTier,
  type PaidTierId,
  type TierId,
} from "./atsforge";

export const ENTITLEMENT_COOKIE_NAME = "atsforge_entitlement";

export interface EntitlementOrder {
  paymentRef: string;
  tier: PaidTierId;
  status: "paid" | "refunded";
  createdAt: string;
}

export interface EntitlementRecord {
  sessionId: string;
  highestTier: TierId;
  paymentIds: string[];
  orders: EntitlementOrder[];
  updatedAt: string;
}

export interface PendingCheckout {
  checkoutSessionId: string;
  checkoutUrl: string;
  createdAt: number;
}

interface PersistedEntitlementFile {
  records: Record<string, EntitlementRecord>;
  processedEvents: string[];
  boundTransactions: Record<string, string>; // paymentRef -> owner sessionId
}

interface GlobalEntitlementState {
  records: Map<string, EntitlementRecord>;
  processedEvents: Set<string>;
  boundTransactions: Map<string, string>;
  pendingCheckouts: Map<string, PendingCheckout>;
  loadedFromDisk: boolean;
  fallbackSigningSecret: string;
}

const GLOBAL_KEY = "__atsforge_entitlement_state_v3__";
const PENDING_CHECKOUT_TTL_MS = 25 * 60 * 1000; // 25 minutes

function getGlobalState(): GlobalEntitlementState {
  const g = globalThis as unknown as Record<string, GlobalEntitlementState | undefined>;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      records: new Map<string, EntitlementRecord>(),
      processedEvents: new Set<string>(),
      boundTransactions: new Map<string, string>(),
      pendingCheckouts: new Map<string, PendingCheckout>(),
      loadedFromDisk: false,
      fallbackSigningSecret: crypto.randomBytes(32).toString("hex"),
    };
  }
  return g[GLOBAL_KEY]!;
}

function getStoreFilePath(): string {
  const customPath = process.env["ATSFORGE_ENTITLEMENTS_FILE"];
  if (customPath && customPath.trim()) {
    return path.resolve(customPath.trim());
  }
  const customDir = process.env["ATSFORGE_DATA_DIR"]?.trim();
  const baseDir = customDir ? path.resolve(customDir) : os.tmpdir();
  return path.join(baseDir, "atsforge-stripe-entitlements.json");
}

function loadStoreFromDisk(state: GlobalEntitlementState): void {
  if (state.loadedFromDisk) return;
  state.loadedFromDisk = true;
  try {
    const filePath = getStoreFilePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedEntitlementFile>;
    if (!parsed || typeof parsed !== "object") return;

    if (parsed.records && typeof parsed.records === "object") {
      for (const [sessionId, rec] of Object.entries(parsed.records)) {
        if (rec && typeof rec.highestTier === "string" && isTierId(rec.highestTier)) {
          state.records.set(sessionId, {
            sessionId,
            highestTier: rec.highestTier,
            paymentIds: Array.isArray(rec.paymentIds)
              ? rec.paymentIds.filter((id): id is string => typeof id === "string")
              : [],
            orders: Array.isArray(rec.orders) ? rec.orders : [],
            updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : new Date().toISOString(),
          });
        }
      }
    }

    if (Array.isArray(parsed.processedEvents)) {
      for (const eventId of parsed.processedEvents) {
        if (typeof eventId === "string" && eventId.length > 0) {
          state.processedEvents.add(eventId);
        }
      }
    }

    if (parsed.boundTransactions && typeof parsed.boundTransactions === "object") {
      for (const [ref, ownerSid] of Object.entries(parsed.boundTransactions)) {
        if (typeof ref === "string" && typeof ownerSid === "string") {
          state.boundTransactions.set(ref, ownerSid);
        }
      }
    }
  } catch {
    // Graceful fallback to in-memory store on read-only/edge runtimes
  }
}

function persistStoreToDisk(state: GlobalEntitlementState): void {
  try {
    const filePath = getStoreFilePath();
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const records: Record<string, EntitlementRecord> = {};
    for (const [key, value] of state.records.entries()) {
      records[key] = value;
    }
    const boundTransactions: Record<string, string> = {};
    for (const [key, value] of state.boundTransactions.entries()) {
      boundTransactions[key] = value;
    }
    const serialized: PersistedEntitlementFile = {
      records,
      processedEvents: Array.from(state.processedEvents).slice(-2000),
      boundTransactions,
    };
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(serialized, null, 2), "utf8");
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Graceful fallback if filesystem is read-only
  }
}

function getSigningSecret(): string {
  const configured =
    process.env["ENTITLEMENT_SIGNING_SECRET"] || process.env["STRIPE_WEBHOOK_SECRET"];
  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }
  return getGlobalState().fallbackSigningSecret;
}

function recomputeHighestTier(orders: EntitlementOrder[]): TierId {
  let highest: TierId = "free";
  for (const order of orders) {
    if (order.status === "paid") {
      highest = maxTier(highest, order.tier);
    }
  }
  return highest;
}

export function isStripeEventProcessed(eventId: string): boolean {
  const state = getGlobalState();
  loadStoreFromDisk(state);
  return state.processedEvents.has(eventId);
}

export function markStripeEventProcessed(eventId: string): void {
  const state = getGlobalState();
  loadStoreFromDisk(state);
  state.processedEvents.add(eventId);
  persistStoreToDisk(state);
}

export function isTransactionBoundToOtherSession(
  paymentRefs: string[],
  sessionId: string,
): boolean {
  const state = getGlobalState();
  loadStoreFromDisk(state);
  for (const ref of paymentRefs) {
    const owner = state.boundTransactions.get(ref);
    if (owner && owner !== sessionId) return true;
  }
  return false;
}

function pendingKey(sessionId: string, tier: PaidTierId): string {
  return `${sessionId}:${tier}`;
}

export function getPendingCheckout(sessionId: string, tier: PaidTierId): PendingCheckout | null {
  const state = getGlobalState();
  const key = pendingKey(sessionId, tier);
  const item = state.pendingCheckouts.get(key);
  if (!item) return null;
  if (Date.now() - item.createdAt > PENDING_CHECKOUT_TTL_MS) {
    state.pendingCheckouts.delete(key);
    return null;
  }
  return item;
}

export function setPendingCheckout(
  sessionId: string,
  tier: PaidTierId,
  checkoutSessionId: string,
  checkoutUrl: string,
): void {
  const state = getGlobalState();
  state.pendingCheckouts.set(pendingKey(sessionId, tier), {
    checkoutSessionId,
    checkoutUrl,
    createdAt: Date.now(),
  });
}

export function clearPendingCheckout(sessionId: string, tier: PaidTierId): void {
  const state = getGlobalState();
  state.pendingCheckouts.delete(pendingKey(sessionId, tier));
}

export function grantEntitlement(
  sessionId: string,
  tier: PaidTierId,
  paymentRefs?: string | string[],
  options?: { allowRebindForRecovery?: boolean },
): EntitlementRecord {
  const state = getGlobalState();
  loadStoreFromDisk(state);

  const refs = (Array.isArray(paymentRefs) ? paymentRefs : paymentRefs ? [paymentRefs] : []).filter(
    Boolean,
  );

  // Prevent unauthorized transaction reuse across different sessions
  if (!options?.allowRebindForRecovery && isTransactionBoundToOtherSession(refs, sessionId)) {
    throw new Error("Transaction is already bound to another session.");
  }

  const existing = state.records.get(sessionId);
  const paymentIds = existing ? [...existing.paymentIds] : [];
  const orders = existing ? [...existing.orders] : [];

  for (const ref of refs) {
    if (!paymentIds.includes(ref)) {
      paymentIds.push(ref);
    }
    state.boundTransactions.set(ref, sessionId);
  }

  const primaryRef = refs[0] ?? `grant_${Date.now()}`;
  const existingOrder = orders.find((o) => refs.includes(o.paymentRef));
  if (!existingOrder) {
    orders.push({
      paymentRef: primaryRef,
      tier,
      status: "paid",
      createdAt: new Date().toISOString(),
    });
  }

  const computedHighest = recomputeHighestTier(orders);
  const nextHighest = existing ? maxTier(existing.highestTier, computedHighest) : computedHighest;

  const record: EntitlementRecord = {
    sessionId,
    highestTier: nextHighest,
    paymentIds,
    orders,
    updatedAt: new Date().toISOString(),
  };
  state.records.set(sessionId, record);
  clearPendingCheckout(sessionId, tier);
  persistStoreToDisk(state);
  return record;
}

/**
 * Revokes an entitlement when a Stripe refund occurs for a paymentIntent / checkoutSession.
 * Recomputes highestTier from any remaining non-refunded orders.
 */
export function revokeEntitlementByPaymentRef(paymentRef: string): EntitlementRecord | null {
  const state = getGlobalState();
  loadStoreFromDisk(state);
  const ownerSessionId = state.boundTransactions.get(paymentRef);
  if (!ownerSessionId) return null;

  const record = state.records.get(ownerSessionId);
  if (!record) return null;

  let changed = false;
  const updatedOrders: EntitlementOrder[] = record.orders.map((order) => {
    if (order.paymentRef === paymentRef || record.paymentIds.includes(paymentRef)) {
      changed = true;
      return { ...order, status: "refunded" as const };
    }
    return order;
  });

  if (!changed) return record;

  const nextRecord: EntitlementRecord = {
    ...record,
    orders: updatedOrders,
    highestTier: recomputeHighestTier(updatedOrders),
    updatedAt: new Date().toISOString(),
  };
  state.records.set(ownerSessionId, nextRecord);
  persistStoreToDisk(state);
  return nextRecord;
}

export function getStoredTier(sessionId: string): TierId {
  const state = getGlobalState();
  loadStoreFromDisk(state);
  return state.records.get(sessionId)?.highestTier ?? "free";
}

export function clearEntitlementStoreForTest(): void {
  const state = getGlobalState();
  state.records.clear();
  state.processedEvents.clear();
  state.boundTransactions.clear();
  state.pendingCheckouts.clear();
  state.loadedFromDisk = true;
}

export function signEntitlementToken(sessionId: string, tier: TierId): string {
  const payload = Buffer.from(JSON.stringify({ s: sessionId, t: tier }), "utf8").toString(
    "base64url",
  );
  const sig = crypto.createHmac("sha256", getSigningSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyEntitlementToken(token: string): { sessionId: string; tier: TierId } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      s?: unknown;
      t?: unknown;
    };
    if (
      typeof parsed.s === "string" &&
      parsed.s.length >= 8 &&
      typeof parsed.t === "string" &&
      isTierId(parsed.t)
    ) {
      return { sessionId: parsed.s, tier: parsed.t };
    }
    return null;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function resolveVerifiedTier(request: Request, sessionId?: string | null): TierId {
  const state = getGlobalState();
  loadStoreFromDisk(state);

  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const token = cookies[ENTITLEMENT_COOKIE_NAME];
  const fromCookie = token ? verifyEntitlementToken(token) : null;

  const effectiveSessionId = sessionId || fromCookie?.sessionId || null;
  if (!effectiveSessionId) return "free";

  const storedRecord = state.records.get(effectiveSessionId);
  // If we have an authoritative server record (including refunded revocations), trust it first
  if (storedRecord) {
    return storedRecord.highestTier;
  }

  if (fromCookie && fromCookie.sessionId === effectiveSessionId) {
    return fromCookie.tier;
  }
  return "free";
}

export function buildEntitlementCookieHeader(
  request: Request,
  sessionId: string,
  tier: TierId,
): string {
  const token = signEntitlementToken(sessionId, tier);
  const url = new URL(request.url);
  const proto = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const isSecure = proto === "https";
  const maxAge = 60 * 60 * 24 * 30; // 30 days
  if (isSecure) {
    return `${ENTITLEMENT_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${ENTITLEMENT_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
}

export function buildEntitlementResponsePayload(sessionId: string, tier: TierId) {
  return {
    sessionId,
    tier,
    unlockedTiers: getUnlockedTiers(tier),
  };
}

export function parsePaidTier(value: unknown): PaidTierId | null {
  if (typeof value === "string" && isPaidTier(value)) {
    return value;
  }
  return null;
}

export function isDemoModeAllowedOnServer(): boolean {
  return process.env["VITE_DEMO_MODE"] === "true" || import.meta.env["VITE_DEMO_MODE"] === "true";
}
