import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SKIN_ID, DICE_SKINS } from "./dice-skins";

const STORAGE_KEY = "realms:dice-skin";

function isKnownSkin(id: string | null): id is string {
  return !!id && DICE_SKINS.some((s) => s.id === id);
}

function readStored(): string {
  if (typeof window === "undefined") return DEFAULT_SKIN_ID;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isKnownSkin(stored)) return stored;
  } catch {
    /* localStorage may be unavailable; fall through to default */
  }
  return DEFAULT_SKIN_ID;
}

/**
 * Device-local dice skin selection backed by localStorage. The chosen skin is
 * remembered across reloads and shared between the standalone roller and the
 * in-session tray (each reads on mount; changes also sync across tabs).
 */
export function useDiceSkin(): [string, (id: string) => void] {
  const [skinId, setSkinId] = useState<string>(readStored);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && isKnownSkin(e.newValue)) {
        setSkinId(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const update = useCallback((id: string) => {
    if (!isKnownSkin(id)) return;
    setSkinId(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* ignore persistence failures */
    }
  }, []);

  return [skinId, update];
}
