import fs from "node:fs";
import os from "node:os";
import path from "node:path";

interface RateBucket {
  count: number;
  resetAt: number;
}

interface DailySpendRecord {
  date: string; // YYYY-MM-DD (UTC)
  estimatedUsd: number;
  requests: number;
  inputChars: number;
  outputChars: number;
}

interface GuardrailPersistedState {
  rates: Record<string, RateBucket>;
  dailySpend: Record<string, DailySpendRecord>;
}

interface GlobalGuardrailState {
  rates: Map<string, RateBucket>;
  dailySpend: Map<string, DailySpendRecord>;
  loaded: boolean;
}

const GLOBAL_KEY = "__atsforge_guardrail_state__";

// Conservative blended cost estimate for gemini-3.5-flash-lite (~4 chars/token)
// ~$0.10 / 1M input tokens, ~$0.40 / 1M output tokens
const USD_PER_INPUT_CHAR = 0.1 / 4_000_000;
const USD_PER_OUTPUT_CHAR = 0.4 / 4_000_000;

function getGlobalState(): GlobalGuardrailState {
  const g = globalThis as unknown as Record<string, GlobalGuardrailState | undefined>;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      rates: new Map(),
      dailySpend: new Map(),
      loaded: false,
    };
  }
  return g[GLOBAL_KEY]!;
}

function getGuardrailFilePath(): string {
  const customDir = process.env["ATSFORGE_DATA_DIR"]?.trim();
  const baseDir = customDir ? path.resolve(customDir) : os.tmpdir();
  return path.join(baseDir, "atsforge-guardrails.json");
}

function loadGuardrails(state: GlobalGuardrailState): void {
  if (state.loaded) return;
  state.loaded = true;
  try {
    const filePath = getGuardrailFilePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<GuardrailPersistedState>;
    const now = Date.now();
    if (parsed.rates && typeof parsed.rates === "object") {
      for (const [k, v] of Object.entries(parsed.rates)) {
        if (v && typeof v.count === "number" && typeof v.resetAt === "number" && v.resetAt > now) {
          state.rates.set(k, v);
        }
      }
    }
    if (parsed.dailySpend && typeof parsed.dailySpend === "object") {
      for (const [k, v] of Object.entries(parsed.dailySpend)) {
        if (v && typeof v.estimatedUsd === "number") {
          state.dailySpend.set(k, v);
        }
      }
    }
  } catch {
    // Graceful fallback to memory on read-only environments
  }
}

function saveGuardrails(state: GlobalGuardrailState): void {
  try {
    const filePath = getGuardrailFilePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const now = Date.now();
    const rates: Record<string, RateBucket> = {};
    for (const [k, v] of state.rates.entries()) {
      if (v.resetAt > now) rates[k] = v;
    }
    const dailySpend: Record<string, DailySpendRecord> = {};
    for (const [k, v] of state.dailySpend.entries()) {
      dailySpend[k] = v;
    }
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ rates, dailySpend }, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch {
    // Ignore read-only fs errors
  }
}

export function getClientIdentifier(request: Request, fallbackSessionId?: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("cf-connecting-ip")?.trim();
  if (ip) return `ip:${ip.slice(0, 64)}`;
  if (fallbackSessionId) return `sess:${fallbackSessionId.slice(0, 64)}`;
  return "anon";
}

export function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const state = getGlobalState();
  loadGuardrails(state);
  const now = Date.now();
  const existing = state.rates.get(bucketKey);

  if (!existing || existing.resetAt <= now) {
    state.rates.set(bucketKey, { count: 1, resetAt: now + windowMs });
    saveGuardrails(state);
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSec: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  state.rates.set(bucketKey, existing);
  saveGuardrails(state);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

function todayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDailyAiSpendCapUsd(): number {
  const raw = Number(process.env["DAILY_AI_SPEND_CAP_USD"]);
  if (Number.isFinite(raw) && raw > 0) return raw;
  return 5.0; // Safe default: $5/day cap protects against runaway AI spend
}

export function estimateGeminiCostUsd(inputChars: number, outputChars: number): number {
  return Number((inputChars * USD_PER_INPUT_CHAR + outputChars * USD_PER_OUTPUT_CHAR).toFixed(6));
}

export function canSpendAiBudget(): {
  allowed: boolean;
  spentTodayUsd: number;
  capUsd: number;
} {
  const state = getGlobalState();
  loadGuardrails(state);
  const key = todayUtcKey();
  const rec = state.dailySpend.get(key);
  const spent = rec?.estimatedUsd ?? 0;
  const cap = getDailyAiSpendCapUsd();
  return {
    allowed: spent < cap,
    spentTodayUsd: Number(spent.toFixed(6)),
    capUsd: cap,
  };
}

export function recordAiUsage(inputChars: number, outputChars: number): number {
  const state = getGlobalState();
  loadGuardrails(state);
  const key = todayUtcKey();
  const cost = estimateGeminiCostUsd(inputChars, outputChars);
  const existing = state.dailySpend.get(key) ?? {
    date: key,
    estimatedUsd: 0,
    requests: 0,
    inputChars: 0,
    outputChars: 0,
  };
  existing.estimatedUsd = Number((existing.estimatedUsd + cost).toFixed(6));
  existing.requests += 1;
  existing.inputChars += inputChars;
  existing.outputChars += outputChars;
  state.dailySpend.set(key, existing);
  saveGuardrails(state);
  return cost;
}

export function getAiSpendSummary(): {
  todayUsd: number;
  totalUsd: number;
  capUsd: number;
  todayRequests: number;
  totalRequests: number;
} {
  const state = getGlobalState();
  loadGuardrails(state);
  const today = state.dailySpend.get(todayUtcKey());
  let totalUsd = 0;
  let totalRequests = 0;
  for (const rec of state.dailySpend.values()) {
    totalUsd += rec.estimatedUsd;
    totalRequests += rec.requests;
  }
  return {
    todayUsd: Number((today?.estimatedUsd ?? 0).toFixed(5)),
    totalUsd: Number(totalUsd.toFixed(5)),
    capUsd: getDailyAiSpendCapUsd(),
    todayRequests: today?.requests ?? 0,
    totalRequests,
  };
}

export function clearGuardrailsForTest(): void {
  const state = getGlobalState();
  state.rates.clear();
  state.dailySpend.clear();
  state.loaded = true;
}

/**
 * Redacts API keys, webhook secrets, Stripe IDs, and email addresses from logs.
 */
export function redactSensitiveText(input: string): string {
  return input
    .replace(/\b(sk|pk|rk|whsec|acct|AIza|AQ\.)[a-zA-Z0-9_.-]+/g, "[REDACTED_KEY]")
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[REDACTED_EMAIL]");
}

/**
 * Wraps untrusted user text inside XML delimiters and strips control markers
 * to reduce prompt-injection risk.
 */
export function wrapUntrustedPromptData(tag: string, value: string): string {
  const safe = value.replace(new RegExp(`</?${tag}>`, "gi"), "").trim();
  return `<${tag}>\n${safe}\n</${tag}>`;
}

/**
 * Sanitizes AI-generated single-file portfolio HTML to prevent XSS while
 * preserving the Tailwind CDN script tag and responsive markup.
 */
export function sanitizePortfolioHtml(html: string): string {
  const TAILWIND_PLACEHOLDER = "___ATSFORGE_TAILWIND_CDN_SCRIPT___";
  let out = html;

  // Preserve ONLY the exact Tailwind CDN script tag
  out = out.replace(
    /<script\s+src=["']https:\/\/cdn\.tailwindcss\.com["']\s*><\/script>/gi,
    TAILWIND_PLACEHOLDER,
  );

  // Remove all other script tags and their contents
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  out = out.replace(/<script\b[^>]*\/?>/gi, "");

  // Remove dangerous embedded elements and meta redirects
  out = out.replace(/<(iframe|object|embed|applet|base)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  out = out.replace(/<(iframe|object|embed|applet|base)\b[^>]*\/?>/gi, "");
  out = out.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi, "");

  // Strip inline JS event handlers (onclick, onerror, onload, etc.)
  out = out.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

  // Block javascript:, vbscript:, and data:text/html schemes in href/src/action
  out = out.replace(
    /\b(href|src|action)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"']*\2/gi,
    '$1="#"',
  );
  out = out.replace(/\b(href|src|action)\s*=\s*(?:javascript|vbscript):[^\s>]*/gi, '$1="#"');

  // Restore the single allowed Tailwind CDN script tag
  out = out.replaceAll(TAILWIND_PLACEHOLDER, '<script src="https://cdn.tailwindcss.com"></script>');

  return out.trim();
}
