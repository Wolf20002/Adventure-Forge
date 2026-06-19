import { useState } from "react";

const HOMEBREW_PREF_KEY = "realms:character-creator:include-homebrew";

/**
 * Persisted, opt-in preference for whether the global Homebrew pool is mixed
 * into character-building option lists alongside the Official (SRD + originals)
 * baseline. Defaults to false so users only see Official content unless they
 * explicitly opt in. Shared between the character creator and the level-up
 * dialog so the choice stays consistent across the app.
 */
export function useHomebrewPref(): [boolean, (v: boolean) => void] {
  const [includeHomebrew, setIncludeHomebrew] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(HOMEBREW_PREF_KEY) === "true";
  });
  const setHomebrew = (v: boolean) => {
    setIncludeHomebrew(v);
    try {
      localStorage.setItem(HOMEBREW_PREF_KEY, String(v));
    } catch {
      // ignore storage failures (private mode, quota)
    }
  };
  return [includeHomebrew, setHomebrew];
}

/** Source param for the reference/compendium endpoints given the toggle. */
export function homebrewSourceParam(
  includeHomebrew: boolean,
): { source: "official" } | undefined {
  return includeHomebrew ? undefined : { source: "official" };
}

/** Human-readable badge label for a non-Official entry source. */
export function sourceLabel(source?: string | null): string | null {
  if (source === "homebrew") return "Homebrew";
  if (source === "original") return "Original";
  return null;
}
