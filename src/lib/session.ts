import type { FreeResult, GenerateInput, PartialPremiumResult } from "./atsforge";

const SESSION_KEY = "atsforge:session";
const SESSION_ID_KEY = "atsforge:sessionId";

export interface SessionData {
  sessionId?: string;
  input: GenerateInput;
  free: FreeResult;
  premium?: PartialPremiumResult;
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      return existing;
    }
    const created = generateId();
    window.localStorage.setItem(SESSION_ID_KEY, created);
    return created;
  } catch {
    try {
      const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
      if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
        return existing;
      }
      const created = generateId();
      window.sessionStorage.setItem(SESSION_ID_KEY, created);
      return created;
    } catch {
      return generateId();
    }
  }
}

export function saveSession(data: SessionData): void {
  const sessionId = data.sessionId || getOrCreateSessionId();
  const payload: SessionData = { ...data, sessionId };
  const serialized = JSON.stringify(payload);
  try {
    window.localStorage.setItem(SESSION_KEY, serialized);
  } catch {
    // Fallback below
  }
  try {
    window.sessionStorage.setItem(SESSION_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSession(): SessionData | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SESSION_KEY);
  } catch {
    raw = null;
  }
  if (!raw) {
    try {
      raw = window.sessionStorage.getItem(SESSION_KEY);
    } catch {
      raw = null;
    }
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SessionData;
    const sessionId = parsed.sessionId || getOrCreateSessionId();
    return { ...parsed, sessionId };
  } catch {
    return null;
  }
}
