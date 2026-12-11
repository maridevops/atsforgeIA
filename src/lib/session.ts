import type { FreeResult, GenerateInput, PremiumResult } from "./atsforge";

const KEY = "atsforge:session";
export interface SessionData {
  input: GenerateInput;
  free: FreeResult;
  premium?: PremiumResult;
}
export function saveSession(data: SessionData): void {
  sessionStorage.setItem(KEY, JSON.stringify(data));
}
export function loadSession(): SessionData | null {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionData;
  } catch {
    return null;
  }
}
