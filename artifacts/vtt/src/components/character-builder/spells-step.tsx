import { useMemo, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  listCompendium,
  getListCompendiumQueryKey,
  type CompendiumEntry,
  type ListCompendiumParams,
} from "@workspace/api-client-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Search } from "lucide-react";
import type { SpellLimits } from "@/lib/dnd-rules";
import { sourceLabel } from "@/lib/use-homebrew-pref";
import {
  useInfiniteCompendium,
  useInfiniteScrollSentinel,
  COMPENDIUM_PAGE_SIZE,
} from "@/components/compendium/use-infinite-compendium";

type SpellEntry = {
  id: string;
  name: string;
  level?: number | null;
  school?: string | null;
  classes?: string[];
  summary?: string | null;
  source?: string | null;
};

type Props = {
  className: string;
  limits: SpellLimits;
  cantrips: string[];
  spells: string[];
  onCantripsChange: (next: string[]) => void;
  onSpellsChange: (next: string[]) => void;
  source?: { source: "official" } | undefined;
};

type LeveledPageParam = { level: number; offset: number };

export function SpellsStep({
  className,
  limits,
  cantrips,
  spells,
  onCantripsChange,
  onSpellsChange,
  source,
}: Props) {
  const [search, setSearch] = useState("");

  const baseParams: ListCompendiumParams = useMemo(() => {
    const p: ListCompendiumParams = { className };
    if (source?.source) p.source = source.source;
    if (search.trim()) p.search = search.trim();
    return p;
  }, [className, source?.source, search]);

  // --- Cantrips (level 0) — paginated incrementally ----------------------
  const cantripParams: ListCompendiumParams = useMemo(
    () => ({ ...baseParams, level: 0 }),
    [baseParams],
  );
  const cantripQuery = useInfiniteCompendium("spells", cantripParams);
  const cantripScrollRef = useRef<HTMLDivElement>(null);
  const cantripSentinelRef = useInfiniteScrollSentinel({
    hasNextPage: cantripQuery.hasNextPage,
    isFetchingNextPage: cantripQuery.isFetchingNextPage,
    fetchNextPage: cantripQuery.fetchNextPage,
    rootRef: cantripScrollRef,
  });
  const cantripOptions = cantripQuery.list as unknown as SpellEntry[];

  // --- Leveled spells (1..maxSpellLevel) — paginated per level -----------
  const maxLevel = limits.maxSpellLevel;
  const leveledQuery = useInfiniteQuery({
    queryKey: [
      ...getListCompendiumQueryKey("spells", baseParams),
      "leveled-infinite",
      maxLevel,
    ],
    queryFn: ({ pageParam }: { pageParam: LeveledPageParam }) =>
      listCompendium("spells", {
        ...baseParams,
        level: pageParam.level,
        limit: COMPENDIUM_PAGE_SIZE,
        offset: pageParam.offset,
      }),
    initialPageParam: { level: 1, offset: 0 } as LeveledPageParam,
    getNextPageParam: (
      lastPage: CompendiumEntry[],
      _all: CompendiumEntry[][],
      lastParam: LeveledPageParam,
    ): LeveledPageParam | undefined => {
      if (lastPage.length === COMPENDIUM_PAGE_SIZE) {
        return { level: lastParam.level, offset: lastParam.offset + COMPENDIUM_PAGE_SIZE };
      }
      if (lastParam.level < maxLevel) {
        return { level: lastParam.level + 1, offset: 0 };
      }
      return undefined;
    },
    enabled: maxLevel >= 1,
  });
  const spellOptions = useMemo<SpellEntry[]>(
    () =>
      (leveledQuery.data?.pages.flat() ?? []) as unknown as SpellEntry[],
    [leveledQuery.data],
  );
  const spellScrollRef = useRef<HTMLDivElement>(null);
  const spellSentinelRef = useInfiniteScrollSentinel({
    hasNextPage: leveledQuery.hasNextPage,
    isFetchingNextPage: leveledQuery.isFetchingNextPage,
    fetchNextPage: leveledQuery.fetchNextPage,
    rootRef: spellScrollRef,
  });

  const toggle = (
    list: string[],
    name: string,
    limit: number,
    onChange: (next: string[]) => void,
  ) => {
    if (list.includes(name)) {
      onChange(list.filter((n) => n !== name));
    } else if (list.length < limit) {
      onChange([...list, name]);
    }
  };

  const spellLimit = limits.preparesSpells
    ? limits.spellsPrepared
    : limits.spellsKnown;

  return (
    <div className="space-y-8">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search spells..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8 h-9"
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <h3 className="font-semibold">Cantrips</h3>
          <Badge variant={cantrips.length > limits.cantripsKnown ? "destructive" : "secondary"}>
            {cantrips.length} / {limits.cantripsKnown}
          </Badge>
        </div>
        {cantripQuery.isLoading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
            <Spinner /> Loading cantrips...
          </div>
        ) : cantripOptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No cantrips available for this class.
          </p>
        ) : (
          <div ref={cantripScrollRef} className="max-h-72 overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {cantripOptions.map((s) => {
                const checked = cantrips.includes(s.name);
                const atLimit = !checked && cantrips.length >= limits.cantripsKnown;
                return (
                  <label
                    key={s.id}
                    className={`flex items-start gap-2 p-2 rounded-md border transition-colors cursor-pointer ${
                      checked
                        ? "border-primary bg-primary/5"
                        : atLimit
                          ? "border-border opacity-50"
                          : "border-border hover:border-primary/40"
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      disabled={atLimit}
                      onCheckedChange={() =>
                        toggle(cantrips, s.name, limits.cantripsKnown, onCantripsChange)
                      }
                      className="mt-0.5"
                    />
                    <span className="flex-1 min-w-0">
                      <span className="text-sm font-medium leading-tight block">
                        {s.name}
                        {sourceLabel(s.source) && (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            · {sourceLabel(s.source)}
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {s.school}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {cantripQuery.hasNextPage && (
              <div ref={cantripSentinelRef} className="flex justify-center py-3 text-muted-foreground">
                {cantripQuery.isFetchingNextPage && <span className="text-xs">Loading more...</span>}
              </div>
            )}
          </div>
        )}
      </div>

      {spellLimit != null && spellLimit > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h3 className="font-semibold">
              {limits.preparesSpells ? "Prepared Spells" : "Spells Known"}
            </h3>
            <Badge
              variant={spells.length > spellLimit ? "destructive" : "secondary"}
            >
              {spells.length} / {spellLimit}
            </Badge>
          </div>
          {leveledQuery.isLoading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
              <Spinner /> Loading spells...
            </div>
          ) : spellOptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No leveled spells available yet.
            </p>
          ) : (
            <div ref={spellScrollRef} className="max-h-72 overflow-y-auto pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {spellOptions.map((s) => {
                  const checked = spells.includes(s.name);
                  const atLimit = !checked && spells.length >= spellLimit;
                  return (
                    <label
                      key={s.id}
                      className={`flex items-start gap-2 p-2 rounded-md border transition-colors cursor-pointer ${
                        checked
                          ? "border-primary bg-primary/5"
                          : atLimit
                            ? "border-border opacity-50"
                            : "border-border hover:border-primary/40"
                      }`}
                    >
                      <Checkbox
                        checked={checked}
                        disabled={atLimit}
                        onCheckedChange={() =>
                          toggle(spells, s.name, spellLimit, onSpellsChange)
                        }
                        className="mt-0.5"
                      />
                      <span className="flex-1 min-w-0">
                        <span className="text-sm font-medium leading-tight block">
                          {s.name}
                          {sourceLabel(s.source) && (
                            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                              · {sourceLabel(s.source)}
                            </span>
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Lv {s.level} · {s.school}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {leveledQuery.hasNextPage && (
                <div ref={spellSentinelRef} className="flex justify-center py-3 text-muted-foreground">
                  {leveledQuery.isFetchingNextPage && <span className="text-xs">Loading more...</span>}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
