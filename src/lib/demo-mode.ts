import { useCallback, useEffect, useState } from "react";
import { DEMO_MODE } from "./atsforge";

const DEMO_STORAGE_KEY = "atsforge:demoUnlock";
const DEMO_EVENT = "atsforge:demo-unlock-change";

function readDemoUnlocked(): boolean {
  if (!DEMO_MODE || typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(DEMO_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function useDemoUnlock(): {
  demoModeEnabled: boolean;
  demoUnlocked: boolean;
  toggleDemoUnlock: () => void;
} {
  const [demoUnlocked, setDemoUnlocked] = useState<boolean>(false);

  useEffect(() => {
    if (!DEMO_MODE) return;
    setDemoUnlocked(readDemoUnlocked());

    const sync = () => setDemoUnlocked(readDemoUnlocked());
    window.addEventListener(DEMO_EVENT, sync);
    return () => window.removeEventListener(DEMO_EVENT, sync);
  }, []);

  const toggleDemoUnlock = useCallback(() => {
    if (!DEMO_MODE || typeof window === "undefined") return;
    const next = !readDemoUnlocked();
    try {
      window.sessionStorage.setItem(DEMO_STORAGE_KEY, next ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
    setDemoUnlocked(next);
    window.dispatchEvent(new CustomEvent(DEMO_EVENT));
  }, []);

  return {
    demoModeEnabled: DEMO_MODE,
    demoUnlocked: DEMO_MODE ? demoUnlocked : false,
    toggleDemoUnlock,
  };
}
