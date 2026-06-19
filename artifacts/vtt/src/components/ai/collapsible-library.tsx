import { useState, useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ArrowUpDown,
  Filter,
} from "lucide-react";

// --- Shared collapse primitives ------------------------------------------

type CollapseMap = Record<string, boolean>;

function readCollapseMap(storageKey: string): CollapseMap {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    return JSON.parse(raw) as CollapseMap;
  } catch {
    return {};
  }
}

function writeCollapseMap(storageKey: string, map: CollapseMap) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(map));
  } catch {
    // Ignore storage errors (e.g. disabled localStorage); collapse stays in-memory.
  }
}

// Tracks which library items are collapsed (true = collapsed; missing = expanded
// by default). State lives at the section level so a single control can collapse
// or expand every item at once, and it is persisted to localStorage per section.
export function useCollapseState(storageKey: string) {
  const [map, setMap] = useState<CollapseMap>(() => readCollapseMap(storageKey));

  useEffect(() => {
    writeCollapseMap(storageKey, map);
  }, [storageKey, map]);

  return {
    isCollapsed: (id: string) => !!map[id],
    toggle: (id: string) =>
      setMap((prev) => {
        const next = { ...prev };
        if (next[id]) delete next[id];
        else next[id] = true;
        return next;
      }),
    setAll: (ids: string[], collapsed: boolean) =>
      setMap((prev) => {
        const next = { ...prev };
        for (const id of ids) {
          if (collapsed) next[id] = true;
          else delete next[id];
        }
        return next;
      }),
  };
}

// --- Shared sort + filter primitives -------------------------------------

// A single persisted string preference (the chosen sort or filter for a tab),
// mirrored to localStorage like the collapse map so it survives reloads.
export function usePersistedPref(storageKey: string, fallback: string) {
  const [value, setValue] = useState<string>(() => {
    try {
      return localStorage.getItem(storageKey) ?? fallback;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      // Ignore storage errors; the preference stays in-memory.
    }
  }, [storageKey, value]);
  return [value, setValue] as const;
}

export type SortOption = { value: string; label: string };

// Newest-saved first. Items missing a timestamp sort last.
export function cmpDateDesc(
  a: { createdAt?: string | null },
  b: { createdAt?: string | null },
): number {
  const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
  const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
  return tb - ta;
}

export function cmpText(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

// Parse a 5E challenge rating string, including fractions (e.g. "1/8" -> 0.125).
export function parseChallengeRating(cr: string): number {
  const s = (cr ?? "").trim();
  if (!s) return 0;
  if (s.includes("/")) {
    const [num, den] = s.split("/");
    const n = Number(num);
    const d = Number(den);
    if (d) return n / d;
  }
  const v = Number(s);
  return Number.isNaN(v) ? 0 : v;
}

// Position of a value within an ordered list; unknown values sort last.
export function ordinalIndex(
  order: readonly string[],
  value: string | null | undefined,
): number {
  if (!value) return Number.MAX_SAFE_INTEGER;
  const idx = order.findIndex((o) => o.toLowerCase() === value.toLowerCase());
  return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
}

// Compare two ordinal values highest-first while always keeping unknowns last.
export function cmpOrdinalDesc(
  order: readonly string[],
  a: string | null | undefined,
  b: string | null | undefined,
): number {
  const ia = ordinalIndex(order, a);
  const ib = ordinalIndex(order, b);
  const aKnown = ia !== Number.MAX_SAFE_INTEGER;
  const bKnown = ib !== Number.MAX_SAFE_INTEGER;
  if (aKnown !== bKnown) return aKnown ? -1 : 1;
  return ib - ia;
}

// Sort a COPY of the fetched list (never mutate the React Query cache) using the
// comparator for the active sort value, falling back to date-saved order.
export function sortLibrary<T>(
  list: T[] | undefined,
  sortValue: string,
  comparators: Record<string, (a: T, b: T) => number>,
): T[] {
  if (!list) return [];
  const compare = comparators[sortValue] ?? comparators.date;
  return [...list].sort(compare);
}

export const DATE_SORT: SortOption = { value: "date", label: "Date saved (newest)" };
export const NAME_SORT: SortOption = { value: "name", label: "Name A-Z" };
export const TITLE_SORT: SortOption = { value: "name", label: "Title A-Z" };

// Standard collapsible library card: a chevron toggle + title, an always-visible
// action slot (e.g. delete), and a detail body that hides when collapsed.
export function CollapsibleItemCard({
  collapsed,
  onToggle,
  title,
  action,
  children,
  className = "bg-card border border-border rounded-xl p-5 shadow-sm space-y-4",
  bodyClassName = "space-y-4",
}: {
  collapsed: boolean;
  onToggle: () => void;
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          className="flex items-start gap-2 text-left min-w-0 flex-1 hover:text-foreground"
          onClick={onToggle}
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <ChevronRight className="w-5 h-5 mt-0.5 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-5 h-5 mt-0.5 shrink-0 text-muted-foreground" />
          )}
          <div className="min-w-0 flex-1">{title}</div>
        </button>
        {action ? (
          <div className="flex items-center gap-2 shrink-0">{action}</div>
        ) : null}
      </div>
      <div className={collapsed ? "hidden" : bodyClassName}>{children}</div>
    </div>
  );
}

// Header row for a library list with optional sort/filter controls and a
// Collapse all / Expand all control. Controls only appear when the list has
// items.
export function LibraryHeader({
  title,
  ids,
  isCollapsed,
  setAll,
  sort,
  filter,
  hasItems,
}: {
  title: string;
  ids: string[];
  isCollapsed: (id: string) => boolean;
  setAll: (ids: string[], collapsed: boolean) => void;
  sort?: {
    value: string;
    onChange: (value: string) => void;
    options: SortOption[];
  };
  filter?: {
    value: string;
    onChange: (value: string) => void;
    options: SortOption[];
  };
  hasItems?: boolean;
}) {
  const allCollapsed = ids.length > 0 && ids.every((id) => isCollapsed(id));
  // Sort/filter controls stay visible whenever the tab has any items, even when
  // the active filter currently hides them all (so the user can clear it).
  const showControls = hasItems ?? ids.length > 0;
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      {showControls && (
        <div className="flex items-center gap-2">
          {filter && (
            <Select value={filter.value} onValueChange={filter.onChange}>
              <SelectTrigger className="h-8 w-auto gap-1 text-xs">
                <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {filter.options.map((o) => (
                  <SelectItem key={o.value} value={o.value} className="text-xs">
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {sort && (
            <Select value={sort.value} onValueChange={sort.onChange}>
              <SelectTrigger className="h-8 w-auto gap-1 text-xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sort.options.map((o) => (
                  <SelectItem key={o.value} value={o.value} className="text-xs">
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {ids.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setAll(ids, !allCollapsed)}
            >
              {allCollapsed ? (
                <ChevronsUpDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronsDownUp className="w-3.5 h-3.5" />
              )}
              {allCollapsed ? "Expand all" : "Collapse all"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
