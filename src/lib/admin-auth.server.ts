import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

interface ClaimedAdminStore {
  salt: string;
  hash: string;
  claimedAt: string;
}

interface GlobalAdminAuthState {
  claimed: ClaimedAdminStore | null;
  loaded: boolean;
  fallbackSigningKey: string;
}

const GLOBAL_KEY = "__atsforge_admin_auth_state__";
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function getGlobalState(): GlobalAdminAuthState {
  const g = globalThis as unknown as Record<string, GlobalAdminAuthState | undefined>;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      claimed: null,
      loaded: false,
      fallbackSigningKey: crypto.randomBytes(32).toString("hex"),
    };
  }
  return g[GLOBAL_KEY]!;
}

function getAdminStorePath(): string {
  const customDir = process.env["ATSFORGE_DATA_DIR"]?.trim();
  const baseDir = customDir ? path.resolve(customDir) : os.tmpdir();
  return path.join(baseDir, "atsforge-admin-auth.json");
}

function loadClaimedAdmin(state: GlobalAdminAuthState): void {
  if (state.loaded) return;
  state.loaded = true;
  try {
    const filePath = getAdminStorePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<ClaimedAdminStore>;
    if (
      typeof parsed.salt === "string" &&
      typeof parsed.hash === "string" &&
      parsed.salt.length >= 16 &&
      parsed.hash.length >= 32
    ) {
      state.claimed = {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt:
          typeof parsed.claimedAt === "string" ? parsed.claimedAt : new Date().toISOString(),
      };
    }
  } catch {
    // Graceful memory fallback
  }
}

function saveClaimedAdmin(claimed: ClaimedAdminStore): void {
  try {
    const filePath = getAdminStorePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(claimed, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch {
    // Graceful memory fallback
  }
}

function getTokenSigningKey(): string {
  const configured =
    process.env["ADMIN_TOKEN_SECRET"] ||
    process.env["ENTITLEMENT_SIGNING_SECRET"] ||
    process.env["STRIPE_WEBHOOK_SECRET"];
  if (configured && configured.trim().length > 0) return configured.trim();
  return getGlobalState().fallbackSigningKey;
}

function getEnvPasscode(): string | null {
  const raw = process.env["ADMIN_PASSCODE"]?.trim();
  return raw && raw.length > 0 ? raw : null;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function safeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getAdminSetupStatus(): {
  needsSetup: boolean;
  configuredViaEnv: boolean;
} {
  if (getEnvPasscode()) {
    return { needsSetup: false, configuredViaEnv: true };
  }
  const state = getGlobalState();
  loadClaimedAdmin(state);
  return {
    needsSetup: state.claimed === null,
    configuredViaEnv: false,
  };
}

export function claimInitialAdminPassword(password: string): { ok: boolean; error?: string } {
  if (getEnvPasscode()) {
    return { ok: false, error: "Admin passcode is already configured via environment variable." };
  }
  const state = getGlobalState();
  loadClaimedAdmin(state);
  if (state.claimed) {
    return { ok: false, error: "Admin password has already been claimed." };
  }
  if (password.length < 10 || password.length > 128) {
    return { ok: false, error: "Choose a password between 10 and 128 characters." };
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  state.claimed = { salt, hash, claimedAt: new Date().toISOString() };
  saveClaimedAdmin(state.claimed);
  return { ok: true };
}

export function verifyAdminPassword(password: string): boolean {
  const envPass = getEnvPasscode();
  if (envPass) {
    return safeEquals(password, envPass);
  }
  const state = getGlobalState();
  loadClaimedAdmin(state);
  if (!state.claimed) return false;
  const computed = hashPassword(password, state.claimed.salt);
  return safeEquals(computed, state.claimed.hash);
}

export function issueAdminToken(): { token: string; expiresAt: string } {
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getTokenSigningKey()).update(payload).digest("base64url");
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyAdminToken(token: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expected = crypto
    .createHmac("sha256", getTokenSigningKey())
    .update(payload)
    .digest("base64url");
  if (!safeEquals(sig, expected)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: unknown;
      exp?: unknown;
    };
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function isAuthorizedAdminRequest(request: Request): boolean {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token && verifyAdminToken(token)) return true;
  }
  return false;
}

export function isAuthorizedCronOrAdminRequest(request: Request): boolean {
  if (isAuthorizedAdminRequest(request)) return true;
  const cronSecret = process.env["CRON_SECRET"]?.trim();
  const headerSecret = request.headers.get("x-cron-secret")?.trim();
  if (cronSecret && headerSecret && safeEquals(headerSecret, cronSecret)) {
    return true;
  }
  return false;
}

export function clearAdminAuthForTest(): void {
  const state = getGlobalState();
  state.claimed = null;
  state.loaded = true;
}
