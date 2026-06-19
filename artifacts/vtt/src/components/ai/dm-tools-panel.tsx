import { useState, useEffect, type ReactNode } from "react";
import {
  useListLibraryNpcs,
  useGenerateLibraryNpc,
  useSaveLibraryNpc,
  useDeleteLibraryNpc,
  useUpdateLibraryNpc,
  useListLibraryEncounters,
  useGenerateLibraryEncounter,
  useSaveLibraryEncounter,
  useDeleteLibraryEncounter,
  useListLibraryHooks,
  useGenerateLibraryHooks,
  useSaveLibraryHook,
  useDeleteLibraryHook,
  useListLibrarySettlements,
  useGenerateLibrarySettlement,
  useSaveLibrarySettlement,
  useDeleteLibrarySettlement,
  useGenerateSettlementMap,
  useGenerateSettlementTownImage,
  useGenerateLibraryLocationDetail,
  useListLibraryMaps,
  useGenerateLibraryMap,
  useDeleteLibraryMap,
  useListLibraryTreasures,
  useGenerateLibraryTreasure,
  useSaveLibraryTreasure,
  useDeleteLibraryTreasure,
  useListLibraryTraps,
  useGenerateLibraryTrap,
  useSaveLibraryTrap,
  useDeleteLibraryTrap,
  useListLibraryTables,
  useGenerateLibraryTable,
  useSaveLibraryTable,
  useDeleteLibraryTable,
  useListLibraryQuests,
  useGenerateLibraryQuest,
  useSaveLibraryQuest,
  useDeleteLibraryQuest,
  useListLibraryPuzzles,
  useGenerateLibraryPuzzle,
  useSaveLibraryPuzzle,
  useDeleteLibraryPuzzle,
  getListLibraryNpcsQueryKey,
  getListLibraryEncountersQueryKey,
  getListLibraryHooksQueryKey,
  getListLibrarySettlementsQueryKey,
  getListLibraryMapsQueryKey,
  getListLibraryTreasuresQueryKey,
  getListLibraryTrapsQueryKey,
  getListLibraryTablesQueryKey,
  getListLibraryQuestsQueryKey,
  getListLibraryPuzzlesQueryKey,
  type GeneratedTreasure,
  type GeneratedTrap,
  type GeneratedTable,
  type GeneratedQuest,
  type GeneratedPuzzle,
  type Settlement,
  useGenerateArt,
  useGenerateMagicItem,
  useGenerateLibraryNpcPortrait,
  useGenerateSettlementNpcPortrait,
  useGenerateSettlementNpcDetails,
  useGenerateSettlementLocationDetails,
  useGenerateEncounterMonsterArt,
  useCreateCompendiumEntry,
  useListCompendium,
  useDeleteCompendiumEntry,
  getListCompendiumQueryKey,
  type GeneratedMagicItem,
  type GeneratedLocationDetail,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  UserPlus,
  Swords,
  Lightbulb,
  Trash,
  Save,
  Sparkles,
  Loader2,
  Map as MapIcon,
  Image as ImageIcon,
  Castle,
  Coins,
  AlertTriangle,
  Dices,
  ScrollText,
  Puzzle as PuzzleIcon,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ArrowUpDown,
  Filter,
  Wand2,
} from "lucide-react";
import { ArtThumb } from "@/components/art-thumb";
import {
  aiErrorMessage,
  NpcDetails,
  SettlementNpcList,
  SettlementLocationList,
  HookCard,
  EncounterDetails,
  SETTLEMENT_SIZES,
  type GeneratedNpc,
  type GeneratedEncounter,
  type GeneratedHook,
  type GeneratedSettlement,
  type SettlementSize,
} from "./ai-tools-panel";
import {
  PresetBar,
  randomItem,
  randomInt,
  NPC_PRESETS,
  ENCOUNTER_PRESETS,
  HOOK_PRESETS,
  SETTLEMENT_PRESETS,
  MAP_PRESETS,
  TREASURE_PRESETS,
  TRAP_PRESETS,
  TABLE_PRESETS,
  TABLE_DIE_VALUES,
  QUEST_PRESETS,
  PUZZLE_PRESETS,
  MAGIC_ITEM_PRESETS,
  type NpcPreset,
  type EncounterPreset,
  type HookPreset,
  type SettlementPreset,
  type MapPreset,
  type TreasurePreset,
  type TrapPreset,
  type TablePreset,
  type QuestPreset,
  type PuzzlePreset,
} from "./generator-presets";
import { PortraitLightbox } from "@/components/portrait-lightbox";
import { AssetImage } from "@/components/asset-image";

type Section =
  | "npc"
  | "encounter"
  | "hooks"
  | "settlement"
  | "map"
  | "treasure"
  | "traps"
  | "tables"
  | "quests"
  | "puzzles"
  | "items";

export function DmToolsPanel() {
  const [section, setSection] = useState<Section>("npc");

  const tabs: { key: Section; label: string; icon: typeof UserPlus }[] = [
    { key: "npc", label: "NPCs", icon: UserPlus },
    { key: "encounter", label: "Encounter", icon: Swords },
    { key: "hooks", label: "Hooks", icon: Lightbulb },
    { key: "settlement", label: "Settlement", icon: Castle },
    { key: "map", label: "Map", icon: MapIcon },
    { key: "treasure", label: "Treasure", icon: Coins },
    { key: "traps", label: "Traps", icon: AlertTriangle },
    { key: "tables", label: "Tables", icon: Dices },
    { key: "quests", label: "Quests", icon: ScrollText },
    { key: "puzzles", label: "Puzzles", icon: PuzzleIcon },
    { key: "items", label: "Magic Items", icon: Wand2 },
  ];

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-1 flex-wrap mb-6">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setSection(t.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              section === t.key
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>
      <div>
        {section === "npc" && <NpcGenerator />}
        {section === "encounter" && <EncounterGenerator />}
        {section === "hooks" && <HookBoard />}
        {section === "settlement" && <SettlementGenerator />}
        {section === "map" && <MapGenerator />}
        {section === "treasure" && <TreasureGenerator />}
        {section === "traps" && <TrapGenerator />}
        {section === "tables" && <TableGenerator />}
        {section === "quests" && <QuestGenerator />}
        {section === "puzzles" && <PuzzleGenerator />}
        {section === "items" && <MagicItemGenerator />}
      </div>
    </div>
  );
}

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
function useCollapseState(storageKey: string) {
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
function usePersistedPref(storageKey: string, fallback: string) {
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

type SortOption = { value: string; label: string };

// Newest-saved first. Items missing a timestamp sort last.
function cmpDateDesc(
  a: { createdAt?: string | null },
  b: { createdAt?: string | null },
): number {
  const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
  const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
  return tb - ta;
}

function cmpText(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

// Parse a 5E challenge rating string, including fractions (e.g. "1/8" -> 0.125).
function parseChallengeRating(cr: string): number {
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
function ordinalIndex(
  order: readonly string[],
  value: string | null | undefined,
): number {
  if (!value) return Number.MAX_SAFE_INTEGER;
  const idx = order.findIndex((o) => o.toLowerCase() === value.toLowerCase());
  return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
}

// Compare two ordinal values highest-first while always keeping unknowns last.
function cmpOrdinalDesc(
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
function sortLibrary<T>(
  list: T[] | undefined,
  sortValue: string,
  comparators: Record<string, (a: T, b: T) => number>,
): T[] {
  if (!list) return [];
  const compare = comparators[sortValue] ?? comparators.date;
  return [...list].sort(compare);
}

// Ordinal orders for tab-specific magnitude sorts (highest/most-significant
// first). Kept local to the panel so sorting never depends on server enums.
const TREASURE_TIER_ORDER = ["0-4", "5-10", "11-16", "17+"] as const;
const TRAP_SEVERITY_ORDER = ["setback", "dangerous", "deadly"] as const;
const PUZZLE_DIFFICULTY_ORDER = ["easy", "medium", "hard"] as const;
const MAGIC_ITEM_RARITY_ORDER = [
  "common",
  "uncommon",
  "rare",
  "very rare",
  "legendary",
  "artifact",
] as const;

const DATE_SORT: SortOption = { value: "date", label: "Date saved (newest)" };
const NAME_SORT: SortOption = { value: "name", label: "Name A-Z" };
const TITLE_SORT: SortOption = { value: "name", label: "Title A-Z" };

const NPC_SORT_OPTIONS: SortOption[] = [
  DATE_SORT,
  NAME_SORT,
  { value: "cr", label: "Challenge Rating" },
  { value: "disposition", label: "Disposition" },
];
const ENCOUNTER_SORT_OPTIONS: SortOption[] = [
  DATE_SORT,
  NAME_SORT,
  { value: "xp", label: "XP" },
];
const HOOK_SORT_OPTIONS: SortOption[] = [DATE_SORT, TITLE_SORT];
const SETTLEMENT_SORT_OPTIONS: SortOption[] = [
  DATE_SORT,
  NAME_SORT,
  { value: "size", label: "Size" },
];
const MAP_SORT_OPTIONS: SortOption[] = [DATE_SORT, NAME_SORT];
const TREASURE_SORT_OPTIONS: SortOption[] = [
  DATE_SORT,
  NAME_SORT,
  { value: "tier", label: "Tier" },
];
const TRAP_SORT_OPTIONS: SortOption[] = [
  DATE_SORT,
  NAME_SORT,
  { value: "severity", label: "Severity" },
];
const TABLE_SORT_OPTIONS: SortOption[] = [
  DATE_SORT,
  NAME_SORT,
  { value: "type", label: "Type" },
];
const QUEST_SORT_OPTIONS: SortOption[] = [DATE_SORT, TITLE_SORT];
const PUZZLE_SORT_OPTIONS: SortOption[] = [
  DATE_SORT,
  NAME_SORT,
  { value: "difficulty", label: "Difficulty" },
];
const MAGIC_ITEM_SORT_OPTIONS: SortOption[] = [
  DATE_SORT,
  NAME_SORT,
  { value: "rarity", label: "Rarity" },
];

// --- NPC disposition -----------------------------------------------------

const NPC_DISPOSITIONS = ["ally", "enemy", "neutral"] as const;
type NpcDisposition = (typeof NPC_DISPOSITIONS)[number];

const DISPOSITION_META: Record<
  NpcDisposition,
  { label: string; className: string }
> = {
  ally: {
    label: "Ally",
    className:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  enemy: {
    label: "Enemy",
    className: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400",
  },
  neutral: {
    label: "Neutral",
    className:
      "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
};

const NPC_FILTER_OPTIONS: SortOption[] = [
  { value: "all", label: "All" },
  { value: "ally", label: "Ally" },
  { value: "enemy", label: "Enemy" },
  { value: "neutral", label: "Neutral" },
];

// Inline, editable disposition tag shown on NPC cards and drafts.
function DispositionBadge({
  value,
  onChange,
  disabled,
}: {
  value: NpcDisposition;
  onChange: (value: NpcDisposition) => void;
  disabled?: boolean;
}) {
  const meta = DISPOSITION_META[value];
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange(v as NpcDisposition)}
      disabled={disabled}
    >
      <SelectTrigger
        className={`h-7 w-auto gap-1 border px-2 text-xs font-medium ${meta.className}`}
        aria-label="NPC disposition"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {NPC_DISPOSITIONS.map((d) => (
          <SelectItem key={d} value={d} className="text-xs">
            {DISPOSITION_META[d].label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// Standard collapsible library card: a chevron toggle + title, an always-visible
// action slot (e.g. delete), and a detail body that hides when collapsed.
function CollapsibleItemCard({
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

// Header row for a library list with a Collapse all / Expand all control that
// only appears when the list has items.
function LibraryHeader({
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

// --- NPC Generator + personal library ------------------------------------

const NPC_COLLAPSE_STORAGE_KEY = "realms:npc-library:collapsed";

function NpcGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: npcs } = useListLibraryNpcs({
    query: { queryKey: getListLibraryNpcsQueryKey() },
  });
  const generate = useGenerateLibraryNpc();
  const save = useSaveLibraryNpc();
  const remove = useDeleteLibraryNpc();
  const update = useUpdateLibraryNpc();
  const draftArt = useGenerateArt();
  const portrait = useGenerateLibraryNpcPortrait();

  const [prompt, setPrompt] = useState("");
  const [locationType, setLocationType] = useState("");
  const [tone, setTone] = useState("");
  const [draft, setDraft] = useState<GeneratedNpc | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListLibraryNpcsQueryKey() });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    NPC_COLLAPSE_STORAGE_KEY,
  );
  const [npcSort, setNpcSort] = usePersistedPref(
    "realms:npc-library:sort",
    "date",
  );
  const [npcFilter, setNpcFilter] = usePersistedPref(
    "realms:npc-library:filter",
    "all",
  );
  type NpcItem = NonNullable<typeof npcs>[number];
  const filteredNpcs =
    npcFilter === "all"
      ? npcs
      : npcs?.filter((n) => n.disposition === npcFilter);
  const sortedNpcs = sortLibrary<NpcItem>(filteredNpcs, npcSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
    name: (a, b) => cmpText(a.name, b.name),
    cr: (a, b) =>
      parseChallengeRating(b.challengeRating) -
        parseChallengeRating(a.challengeRating) || cmpText(a.name, b.name),
    disposition: (a, b) =>
      ordinalIndex(NPC_DISPOSITIONS, a.disposition) -
        ordinalIndex(NPC_DISPOSITIONS, b.disposition) || cmpText(a.name, b.name),
  });
  const npcIds = sortedNpcs.map((n) => n.id);

  const applyPreset = (v: NpcPreset) => {
    setPrompt(v.prompt);
    setLocationType(v.locationType ?? "");
    setTone(v.tone ?? "");
  };
  const handleRandom = () => applyPreset(randomItem(NPC_PRESETS).roll());

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    generate.mutate(
      {
        data: {
          prompt,
          locationType: locationType || undefined,
          tone: tone || undefined,
        },
      },
      {
        onSuccess: (npc) => setDraft(npc as GeneratedNpc),
        onError: (err) =>
          toast({
            title: "Could not generate NPC",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    save.mutate(
      { data: { ...draft, source: "manual" } },
      {
        onSuccess: () => {
          toast({ title: `${draft.name} saved to library` });
          setDraft(null);
          invalidate();
        },
      },
    );
  };

  const handleDraftPortrait = () => {
    if (!draft) return;
    draftArt.mutate(
      {
        data: {
          kind: "portrait",
          subject: `${draft.name}, a ${draft.race} ${draft.role}. ${draft.personality}`,
        },
      },
      {
        onSuccess: (res) =>
          setDraft((prev) => (prev ? { ...prev, portraitUrl: res.url } : prev)),
        onError: (err) =>
          toast({
            title: "Could not generate portrait",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-primary" /> NPC Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Conjure a fully statted NPC and keep it in your personal library.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={NPC_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="space-y-2">
          <Label>Prompt</Label>
          <Input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. A grizzled dwarven blacksmith with a secret"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Location (optional)</Label>
            <Input
              value={locationType}
              onChange={(e) => setLocationType(e.target.value)}
              placeholder="Tavern, temple..."
            />
          </div>
          <div className="space-y-2">
            <Label>Tone (optional)</Label>
            <Input
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="Sinister, comedic..."
            />
          </div>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending || !prompt.trim()}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate NPC
        </Button>
      </div>

      {draft && (
        <div className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-3 min-w-0">
              <ArtThumb
                url={draft.portraitUrl}
                pending={draftArt.isPending}
                onGenerate={handleDraftPortrait}
                label="portrait"
              />
              <NpcDetails npc={draft} />
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <DispositionBadge
                value={draft.disposition ?? "neutral"}
                onChange={(disposition) =>
                  setDraft((prev) => (prev ? { ...prev, disposition } : prev))
                }
              />
              <Button
                size="sm"
                onClick={handleSaveDraft}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="NPC Library"
          ids={npcIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          hasItems={(npcs?.length ?? 0) > 0}
          filter={{
            value: npcFilter,
            onChange: setNpcFilter,
            options: NPC_FILTER_OPTIONS,
          }}
          sort={{
            value: npcSort,
            onChange: setNpcSort,
            options: NPC_SORT_OPTIONS,
          }}
        />
        {npcs?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved NPCs yet.
          </p>
        )}
        {npcs && npcs.length > 0 && sortedNpcs.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No NPCs match this filter.
          </p>
        )}
        {sortedNpcs.map((npc) => (
          <CollapsibleItemCard
            key={npc.id}
            collapsed={isCollapsed(npc.id)}
            onToggle={() => toggle(npc.id)}
            className="bg-card border border-border rounded-xl p-4 shadow-sm space-y-3"
            bodyClassName="flex items-start gap-3 min-w-0"
            title={
              <h3 className="font-serif font-bold text-lg truncate">
                {npc.name}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  {npc.race} {npc.role}
                </span>
              </h3>
            }
            action={
              <div className="flex items-center gap-1">
                <DispositionBadge
                  value={npc.disposition as NpcDisposition}
                  disabled={
                    update.isPending && update.variables?.npcId === npc.id
                  }
                  onChange={(disposition) =>
                    update.mutate(
                      { npcId: npc.id, data: { disposition } },
                      { onSuccess: invalidate },
                    )
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-8 h-8 text-muted-foreground hover:text-destructive"
                  onClick={() =>
                    remove.mutate({ npcId: npc.id }, { onSuccess: invalidate })
                  }
                >
                  <Trash className="w-4 h-4" />
                </Button>
              </div>
            }
          >
            <ArtThumb
              url={npc.portraitUrl}
              pending={
                portrait.isPending && portrait.variables?.npcId === npc.id
              }
              onGenerate={() =>
                portrait.mutate(
                  { npcId: npc.id },
                  {
                    onSuccess: invalidate,
                    onError: (err) =>
                      toast({
                        title: "Could not generate portrait",
                        description: aiErrorMessage(err),
                        variant: "destructive",
                      }),
                  },
                )
              }
              label="portrait"
            />
            <NpcDetails npc={npc as GeneratedNpc} source={npc.source} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

// --- Encounter generator + personal library ------------------------------

function EncounterGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: encounters } = useListLibraryEncounters({
    query: { queryKey: getListLibraryEncountersQueryKey() },
  });
  const generate = useGenerateLibraryEncounter();
  const save = useSaveLibraryEncounter();
  const remove = useDeleteLibraryEncounter();
  const draftMonsterArt = useGenerateArt();
  const monsterArt = useGenerateEncounterMonsterArt();
  const [draftArtIndex, setDraftArtIndex] = useState<number | null>(null);

  const [partyLevel, setPartyLevel] = useState("3");
  const [partySize, setPartySize] = useState("4");
  const [terrain, setTerrain] = useState("forest");
  const [difficulty, setDifficulty] = useState<
    "easy" | "medium" | "hard" | "deadly"
  >("medium");
  const [result, setResult] = useState<GeneratedEncounter | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getListLibraryEncountersQueryKey(),
    });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    "realms:encounter-library:collapsed",
  );
  const [encounterSort, setEncounterSort] = usePersistedPref(
    "realms:encounter-library:sort",
    "date",
  );
  type EncounterItem = NonNullable<typeof encounters>[number];
  const sortedEncounters = sortLibrary<EncounterItem>(
    encounters,
    encounterSort,
    {
      date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
      name: (a, b) => cmpText(a.name, b.name),
      xp: (a, b) => b.xpReward - a.xpReward || cmpText(a.name, b.name),
    },
  );
  const encounterIds = sortedEncounters.map((e) => e.id);

  const applyPreset = (v: EncounterPreset) => {
    setTerrain(v.terrain);
    setDifficulty(v.difficulty);
  };
  const handleRandom = () => {
    const preset = randomItem(ENCOUNTER_PRESETS).roll();
    setTerrain(preset.terrain);
    setDifficulty(preset.difficulty);
    setPartyLevel(String(randomInt(1, 15)));
    setPartySize(String(randomInt(3, 6)));
  };

  const handleGenerate = () => {
    generate.mutate(
      {
        data: {
          partyLevel: parseInt(partyLevel) || 1,
          partySize: parseInt(partySize) || 1,
          terrain,
          difficulty,
        },
      },
      {
        onSuccess: (enc) => setResult(enc as GeneratedEncounter),
        onError: (err) =>
          toast({
            title: "Could not generate encounter",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSave = () => {
    if (!result) return;
    save.mutate(
      { data: result },
      {
        onSuccess: () => {
          toast({ title: `${result.name} saved to library` });
          setResult(null);
          invalidate();
        },
      },
    );
  };

  const handleDraftMonsterArt = (index: number) => {
    if (!result) return;
    const monster = result.monsters[index];
    setDraftArtIndex(index);
    draftMonsterArt.mutate(
      {
        data: {
          kind: "token",
          subject: monster.statBlock
            ? `${monster.name}, a ${monster.statBlock.size} ${monster.statBlock.type}`
            : monster.name,
        },
      },
      {
        onSuccess: (res) =>
          setResult((prev) =>
            prev
              ? {
                  ...prev,
                  monsters: prev.monsters.map((m, i) =>
                    i === index ? { ...m, artUrl: res.url } : m,
                  ),
                }
              : prev,
          ),
        onError: (err) =>
          toast({
            title: "Could not generate token art",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
        onSettled: () => setDraftArtIndex(null),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <Swords className="w-5 h-5 text-primary" /> Random Encounter
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Build a balanced combat encounter and save it for later.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={ENCOUNTER_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Party Level</Label>
            <Input
              type="number"
              value={partyLevel}
              onChange={(e) => setPartyLevel(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Party Size</Label>
            <Input
              type="number"
              value={partySize}
              onChange={(e) => setPartySize(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Terrain</Label>
            <Input
              value={terrain}
              onChange={(e) => setTerrain(e.target.value)}
              placeholder="Forest, dungeon, swamp..."
            />
          </div>
          <div className="space-y-2">
            <Label>Difficulty</Label>
            <Select
              value={difficulty}
              onValueChange={(v) =>
                setDifficulty(v as "easy" | "medium" | "hard" | "deadly")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="easy">Easy</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="hard">Hard</SelectItem>
                <SelectItem value="deadly">Deadly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Encounter
        </Button>
      </div>

      {result && (
        <div className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-bold text-lg">{result.name}</h3>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                {result.xpReward} XP
              </span>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setResult(null)}>
                Discard
              </Button>
            </div>
          </div>
          <EncounterDetails
            encounter={result}
            onMonsterArt={handleDraftMonsterArt}
            artPendingIndex={draftArtIndex}
          />
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Encounter Library"
          ids={encounterIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: encounterSort,
            onChange: setEncounterSort,
            options: ENCOUNTER_SORT_OPTIONS,
          }}
        />
        {encounters?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved encounters yet.
          </p>
        )}
        {sortedEncounters.map((enc) => (
          <CollapsibleItemCard
            key={enc.id}
            collapsed={isCollapsed(enc.id)}
            onToggle={() => toggle(enc.id)}
            className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-3"
            bodyClassName="space-y-3"
            title={<h3 className="font-serif font-bold text-lg">{enc.name}</h3>}
            action={
              <>
                <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                  {enc.xpReward} XP
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-8 h-8 text-muted-foreground hover:text-destructive"
                  onClick={() =>
                    remove.mutate(
                      { encounterId: enc.id },
                      { onSuccess: invalidate },
                    )
                  }
                >
                  <Trash className="w-4 h-4" />
                </Button>
              </>
            }
          >
            <EncounterDetails
              encounter={enc as GeneratedEncounter}
              onMonsterArt={(index) =>
                monsterArt.mutate(
                  { encounterId: enc.id, monsterIndex: index },
                  {
                    onSuccess: invalidate,
                    onError: (err) =>
                      toast({
                        title: "Could not generate token art",
                        description: aiErrorMessage(err),
                        variant: "destructive",
                      }),
                  },
                )
              }
              artPendingIndex={
                monsterArt.isPending &&
                monsterArt.variables?.encounterId === enc.id
                  ? (monsterArt.variables?.monsterIndex ?? null)
                  : null
              }
            />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

// --- Magic item forge (saves to homebrew compendium) ---------------------

const MAGIC_ITEM_RARITIES = [
  "common",
  "uncommon",
  "rare",
  "very rare",
  "legendary",
  "artifact",
];

function MagicItemGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generate = useGenerateMagicItem();
  const art = useGenerateArt();
  const save = useCreateCompendiumEntry();
  const { data: savedItems } = useListCompendium("magic-items", {
    source: "homebrew",
  });
  const removeItem = useDeleteCompendiumEntry();

  const [description, setDescription] = useState("");
  const [rarity, setRarity] = useState("auto");
  const [level, setLevel] = useState("");
  const [draft, setDraft] = useState<GeneratedMagicItem | null>(null);
  const [artUrl, setArtUrl] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null,
  );

  const { isCollapsed, toggle, setAll } = useCollapseState(
    "realms:magic-item-forge:collapsed",
  );
  const draftIds = draft ? [draft.name] : [];
  const {
    isCollapsed: itemCollapsed,
    toggle: toggleItem,
    setAll: setAllItems,
  } = useCollapseState("realms:magic-item-library:collapsed");
  const [itemSort, setItemSort] = usePersistedPref(
    "realms:magic-item-library:sort",
    "date",
  );
  type SavedMagicItem = NonNullable<typeof savedItems>[number];
  const sortedItems = sortLibrary<SavedMagicItem>(savedItems, itemSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
    name: (a, b) => cmpText(a.name, b.name),
    rarity: (a, b) =>
      cmpOrdinalDesc(MAGIC_ITEM_RARITY_ORDER, a.rarity, b.rarity) ||
      cmpText(a.name, b.name),
  });
  const itemIds = sortedItems.map((e) => e.id);

  const runGenerate = (data: {
    description: string;
    rarity?: string;
    level?: number;
  }) => {
    generate.mutate(
      { data },
      {
        onSuccess: (item) => {
          setDraft(item);
          setArtUrl(null);
        },
        onError: (err) =>
          toast({
            title: "Could not forge magic item",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleGenerate = () => {
    if (!description.trim()) return;
    runGenerate({
      description,
      rarity: rarity === "auto" ? undefined : rarity,
      level: level ? parseInt(level, 10) || undefined : undefined,
    });
  };

  const handleRandom = () => {
    const preset = randomItem(MAGIC_ITEM_PRESETS).roll();
    runGenerate({ description: preset.description, rarity: preset.rarity });
  };

  const handleArt = () => {
    if (!draft) return;
    art.mutate(
      {
        data: { kind: "item", subject: `${draft.name}. ${draft.description}` },
      },
      {
        onSuccess: (res) => setArtUrl(res.url),
        onError: (err) =>
          toast({
            title: "Could not generate item art",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSave = () => {
    if (!draft) return;
    save.mutate(
      {
        category: "magic-items",
        data: {
          name: draft.name,
          summary: `${draft.rarity} ${draft.itemType}`.trim(),
          rarity: draft.rarity,
          data: {
            itemType: draft.itemType,
            rarity: draft.rarity,
            requiresAttunement: draft.requiresAttunement,
            attunement: draft.attunement,
            properties: draft.properties,
            desc: [draft.description],
            ...(artUrl ? { imageUrl: artUrl } : {}),
          },
        },
      },
      {
        onSuccess: () => {
          toast({ title: `${draft.name} saved to the homebrew compendium` });
          setDraft(null);
          setArtUrl(null);
          setDescription("");
          queryClient.invalidateQueries({
            queryKey: getListCompendiumQueryKey("magic-items"),
          });
        },
        onError: (err) =>
          toast({
            title: "Could not save magic item",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <Wand2 className="w-5 h-5 text-primary" /> Magic Item Forge
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Describe a magic item or weapon and forge a fully statted entry for
          your homebrew compendium.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. A blade of black glass that drinks the light around it"
            rows={3}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Rarity (optional)</Label>
            <Select value={rarity} onValueChange={setRarity}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Let the AI decide</SelectItem>
                {MAGIC_ITEM_RARITIES.map((r) => (
                  <SelectItem key={r} value={r} className="capitalize">
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Item level (optional)</Label>
            <Input
              type="number"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              placeholder="e.g. 5"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleGenerate}
            disabled={generate.isPending || !description.trim()}
            className="gap-2"
          >
            {generate.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Forge Item
          </Button>
          <Button
            variant="outline"
            onClick={handleRandom}
            disabled={generate.isPending}
            className="gap-2"
          >
            {generate.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Dices className="w-4 h-4" />
            )}
            Surprise me
          </Button>
        </div>
      </div>

      {draft && (
        <div className="space-y-3">
          <LibraryHeader
            title="Forged Item"
            ids={draftIds}
            isCollapsed={isCollapsed}
            setAll={setAll}
          />
          <CollapsibleItemCard
            collapsed={isCollapsed(draft.name)}
            onToggle={() => toggle(draft.name)}
            className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-4"
            title={
              <div className="flex items-baseline gap-2 flex-wrap">
                <h3 className="font-serif font-bold text-lg">{draft.name}</h3>
                <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded capitalize">
                  {draft.rarity}
                </span>
                <span className="text-sm text-muted-foreground">
                  {draft.itemType}
                </span>
              </div>
            }
          >
            <div className="flex items-start gap-4">
              <ArtThumb
                url={artUrl}
                pending={art.isPending}
                onGenerate={handleArt}
                label="art"
                onView={
                  artUrl
                    ? () =>
                        setLightbox({
                          src: artUrl,
                          alt: `${draft.name} art`,
                        })
                    : undefined
                }
              />
              <div className="space-y-2 min-w-0 flex-1">
                {draft.requiresAttunement && (
                  <p className="text-xs text-muted-foreground">
                    Requires attunement
                    {draft.attunement ? ` ${draft.attunement}` : ""}
                  </p>
                )}
                {draft.properties.length > 0 && (
                  <ul className="list-disc list-inside text-sm space-y-0.5">
                    {draft.properties.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
                <p className="text-sm whitespace-pre-wrap">
                  {draft.description}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={handleSave}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save to compendium
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDraft(null);
                  setArtUrl(null);
                }}
              >
                Discard
              </Button>
            </div>
          </CollapsibleItemCard>
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Magic Item Library"
          ids={itemIds}
          isCollapsed={itemCollapsed}
          setAll={setAllItems}
          sort={{
            value: itemSort,
            onChange: setItemSort,
            options: MAGIC_ITEM_SORT_OPTIONS,
          }}
        />
        {savedItems?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved magic items yet. Forge one above to start your homebrew
            compendium.
          </p>
        )}
        {sortedItems.map((item) => (
          <CollapsibleItemCard
            key={item.id}
            collapsed={itemCollapsed(item.id)}
            onToggle={() => toggleItem(item.id)}
            className="bg-card border border-border rounded-xl p-4 shadow-sm space-y-2"
            bodyClassName="space-y-2"
            title={
              <div className="flex items-baseline gap-2 flex-wrap">
                <h3 className="font-serif font-bold text-lg">{item.name}</h3>
                {item.rarity && (
                  <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded capitalize">
                    {item.rarity}
                  </span>
                )}
              </div>
            }
            action={
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-muted-foreground hover:text-destructive"
                onClick={() =>
                  removeItem.mutate(
                    { category: "magic-items", entryId: item.id },
                    {
                      onSuccess: () =>
                        queryClient.invalidateQueries({
                          queryKey: getListCompendiumQueryKey("magic-items"),
                        }),
                    },
                  )
                }
              >
                <Trash className="w-4 h-4" />
              </Button>
            }
          >
            {item.summary && (
              <p className="text-sm capitalize text-muted-foreground">
                {item.summary}
              </p>
            )}
          </CollapsibleItemCard>
        ))}
      </div>

      <PortraitLightbox
        open={lightbox !== null}
        onOpenChange={(o) => {
          if (!o) setLightbox(null);
        }}
        src={lightbox?.src}
        alt={lightbox?.alt ?? ""}
      />
    </div>
  );
}

// --- Adventure hook board + personal library -----------------------------

const HOOK_COLLAPSE_STORAGE_KEY = "realms:hook-library:collapsed";

function HookBoard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: hooks } = useListLibraryHooks({
    query: { queryKey: getListLibraryHooksQueryKey() },
  });
  const generate = useGenerateLibraryHooks();
  const save = useSaveLibraryHook();
  const remove = useDeleteLibraryHook();

  const [theme, setTheme] = useState("");
  const [recentEvents, setRecentEvents] = useState("");
  const [drafts, setDrafts] = useState<GeneratedHook[]>([]);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListLibraryHooksQueryKey() });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    HOOK_COLLAPSE_STORAGE_KEY,
  );
  const [hookSort, setHookSort] = usePersistedPref(
    "realms:hook-library:sort",
    "date",
  );
  type HookItem = NonNullable<typeof hooks>[number];
  const sortedHooks = sortLibrary<HookItem>(hooks, hookSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.title, b.title),
    name: (a, b) => cmpText(a.title, b.title),
  });
  const hookIds = sortedHooks.map((h) => h.id);

  const applyPreset = (v: HookPreset) => setTheme(v.theme);
  const handleRandom = () => applyPreset(randomItem(HOOK_PRESETS).roll());

  const handleGenerate = () => {
    if (!theme.trim()) return;
    generate.mutate(
      { data: { theme, recentEvents: recentEvents || undefined } },
      {
        onSuccess: (result) => setDrafts(result as GeneratedHook[]),
        onError: (err) =>
          toast({
            title: "Could not generate hooks",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handlePin = (hook: GeneratedHook) => {
    save.mutate(
      { data: hook },
      {
        onSuccess: () => {
          toast({ title: "Hook saved to library" });
          setDrafts((d) => d.filter((h) => h !== hook));
          invalidate();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-primary" /> Adventure Hooks
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Spin up plot hooks and keep your favorites in your library.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={HOOK_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="space-y-2">
          <Label>Campaign Theme</Label>
          <Input
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            placeholder="e.g. Political intrigue in a coastal city"
          />
        </div>
        <div className="space-y-2">
          <Label>Recent Events (optional)</Label>
          <Textarea
            value={recentEvents}
            onChange={(e) => setRecentEvents(e.target.value)}
            placeholder="What just happened in the campaign?"
            className="min-h-[60px]"
          />
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending || !theme.trim()}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Hooks
        </Button>
      </div>

      {drafts.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Suggestions
          </h3>
          {drafts.map((hook, i) => (
            <HookCard
              key={`${hook.title}-${i}`}
              hook={hook}
              action={
                <Button
                  size="sm"
                  onClick={() => handlePin(hook)}
                  disabled={save.isPending}
                  className="gap-1"
                >
                  <Save className="w-3.5 h-3.5" /> Save
                </Button>
              }
            />
          ))}
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Saved Hooks"
          ids={hookIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: hookSort,
            onChange: setHookSort,
            options: HOOK_SORT_OPTIONS,
          }}
        />
        {hooks?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved hooks yet.
          </p>
        )}
        {sortedHooks.map((hook) => (
          <CollapsibleItemCard
            key={hook.id}
            collapsed={isCollapsed(hook.id)}
            onToggle={() => toggle(hook.id)}
            className="bg-card border border-border rounded-xl p-4 shadow-sm space-y-2"
            bodyClassName="space-y-2"
            title={
              <h3 className="font-serif font-bold truncate">{hook.title}</h3>
            }
            action={
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-muted-foreground hover:text-destructive"
                onClick={() =>
                  remove.mutate({ hookId: hook.id }, { onSuccess: invalidate })
                }
              >
                <Trash className="w-4 h-4" />
              </Button>
            }
          >
            <p className="text-sm">{hook.premise}</p>
            {hook.keyNpcs.length > 0 && (
              <p className="text-sm">
                <span className="font-semibold">Key NPCs: </span>
                {hook.keyNpcs.join(", ")}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold">If ignored: </span>
              {hook.consequence}
            </p>
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

// --- Settlement generator + personal library -----------------------------

function SettlementGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: settlements } = useListLibrarySettlements({
    query: { queryKey: getListLibrarySettlementsQueryKey() },
  });
  const generate = useGenerateLibrarySettlement();
  const save = useSaveLibrarySettlement();
  const remove = useDeleteLibrarySettlement();

  const [description, setDescription] = useState("");
  const [size, setSize] = useState<SettlementSize>("village");
  const [draft, setDraft] = useState<GeneratedSettlement | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getListLibrarySettlementsQueryKey(),
    });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    SETTLEMENT_COLLAPSE_STORAGE_KEY,
  );
  const [settlementSort, setSettlementSort] = usePersistedPref(
    "realms:settlement-library:sort",
    "date",
  );
  type SettlementItem = NonNullable<typeof settlements>[number];
  const sortedSettlements = sortLibrary<SettlementItem>(
    settlements,
    settlementSort,
    {
      date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
      name: (a, b) => cmpText(a.name, b.name),
      size: (a, b) =>
        cmpOrdinalDesc(SETTLEMENT_SIZES, a.size, b.size) ||
        cmpText(a.name, b.name),
    },
  );
  const settlementIds = sortedSettlements.map((s) => s.id);

  const applyPreset = (v: SettlementPreset) => {
    setDescription(v.description);
    setSize(v.size);
  };
  const handleRandom = () => {
    const preset = randomItem(SETTLEMENT_PRESETS).roll();
    setDescription(preset.description);
    setSize(preset.size);
  };

  const handleGenerate = () => {
    if (!description.trim()) return;
    generate.mutate(
      { data: { description, size } },
      {
        onSuccess: (s) => setDraft(s as GeneratedSettlement),
        onError: (err) =>
          toast({
            title: "Could not generate settlement",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    save.mutate(
      { data: { ...draft, size } },
      {
        onSuccess: () => {
          toast({ title: `${draft.name} saved to library` });
          setDraft(null);
          invalidate();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <Castle className="w-5 h-5 text-primary" /> Settlement Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Conjure a complete settlement scaled to its size.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={SETTLEMENT_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="space-y-2">
          <Label>Description</Label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. A frosty fishing village on a northern fjord"
          />
        </div>
        <div className="space-y-2">
          <Label>Size</Label>
          <Select value={size} onValueChange={(v) => setSize(v as SettlementSize)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SETTLEMENT_SIZES.map((s) => (
                <SelectItem key={s} value={s} className="capitalize">
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending || !description.trim()}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Settlement
        </Button>
      </div>

      {draft && (
        <div className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-bold text-lg">
              {draft.name}{" "}
              <span className="text-sm font-normal text-muted-foreground capitalize">
                ({draft.size})
              </span>
            </h3>
            <div className="flex flex-col gap-2 shrink-0">
              <Button
                size="sm"
                onClick={handleSaveDraft}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
          <LibrarySettlementDetails settlement={draft} />
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Settlement Library"
          ids={settlementIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: settlementSort,
            onChange: setSettlementSort,
            options: SETTLEMENT_SORT_OPTIONS,
          }}
        />
        {settlements?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved settlements yet.
          </p>
        )}
        {sortedSettlements.map((settlement) => (
          <CollapsibleItemCard
            key={settlement.id}
            collapsed={isCollapsed(settlement.id)}
            onToggle={() => toggle(settlement.id)}
            title={
              <h3 className="font-serif font-bold text-lg">
                {settlement.name}{" "}
                <span className="text-sm font-normal text-muted-foreground capitalize">
                  ({settlement.size})
                </span>
              </h3>
            }
            action={
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-muted-foreground hover:text-destructive"
                onClick={() =>
                  remove.mutate(
                    { settlementId: settlement.id },
                    { onSuccess: invalidate },
                  )
                }
              >
                <Trash className="w-4 h-4" />
              </Button>
            }
          >
            <LibrarySettlementDetails
              settlement={settlement as GeneratedSettlement}
              settlementId={settlement.id}
            />
            <SettlementArt settlement={settlement} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

const SETTLEMENT_COLLAPSE_STORAGE_KEY = "realms:settlement-library:collapsed";

function LibrarySettlementDetails({
  settlement,
  settlementId,
}: {
  settlement: GeneratedSettlement;
  settlementId?: string;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generate = useGenerateLibraryNpc();
  const generateForView = useGenerateLibraryNpc();
  const generateLocation = useGenerateLibraryLocationDetail();
  const save = useSaveLibraryNpc();
  const npcPortrait = useGenerateSettlementNpcPortrait();
  const npcDetails = useGenerateSettlementNpcDetails();
  const locationDetails = useGenerateSettlementLocationDetails();
  const [promotingIndex, setPromotingIndex] = useState<number | null>(null);

  const settlementContext = `${settlement.name} (${settlement.size})`;
  const npcPrompt = (npc: GeneratedSettlement["npcs"][number]) =>
    `${npc.name}, a ${npc.race} ${npc.role}. ${npc.description}`;

  const saveNpc = (
    npc: GeneratedSettlement["npcs"][number],
    generated: GeneratedNpc,
    onDone: () => void,
  ) => {
    save.mutate(
      {
        data: {
          ...generated,
          name: npc.name,
          race: npc.race,
          role: npc.role,
          source: "manual",
        },
      },
      {
        onSuccess: () => {
          toast({ title: `${npc.name} added to NPC library` });
          queryClient.invalidateQueries({
            queryKey: getListLibraryNpcsQueryKey(),
          });
          onDone();
        },
        onError: (err) => {
          toast({
            title: "Could not save NPC",
            description: aiErrorMessage(err),
            variant: "destructive",
          });
          onDone();
        },
      },
    );
  };

  const promote = (
    npc: GeneratedSettlement["npcs"][number],
    index: number,
  ) => {
    setPromotingIndex(index);
    generate.mutate(
      {
        data: {
          prompt: npcPrompt(npc),
          locationType: `${settlement.name} (${settlement.size})`,
        },
      },
      {
        onSuccess: (generated) => {
          saveNpc(npc, generated as GeneratedNpc, () =>
            setPromotingIndex(null),
          );
        },
        onError: (err) => {
          toast({
            title: "Could not promote NPC",
            description: aiErrorMessage(err),
            variant: "destructive",
          });
          setPromotingIndex(null);
        },
      },
    );
  };

  const generateNpcDetails = async (
    npc: GeneratedSettlement["npcs"][number],
    index: number,
  ): Promise<GeneratedNpc> => {
    // Saved library settlements have an id: persist details on the record so
    // re-expanding never regenerates. Unsaved drafts fall back to in-memory.
    if (settlementId) {
      const updated = await npcDetails.mutateAsync({
        settlementId,
        npcIndex: index,
      });
      queryClient.invalidateQueries({
        queryKey: getListLibrarySettlementsQueryKey(),
      });
      const saved = updated.npcs[index]?.details;
      if (saved) {
        return { name: npc.name, race: npc.race, role: npc.role, ...saved };
      }
    }
    const generated = await generateForView.mutateAsync({
      data: {
        prompt: npcPrompt(npc),
        locationType: settlementContext,
      },
    });
    return {
      ...(generated as GeneratedNpc),
      name: npc.name,
      race: npc.race,
      role: npc.role,
    };
  };

  const generateLocationDetails = async (
    loc: GeneratedSettlement["locations"][number],
    index: number,
  ): Promise<GeneratedLocationDetail> => {
    // Saved library settlements have an id: persist details on the record so
    // re-expanding never regenerates. Unsaved drafts fall back to in-memory.
    if (settlementId) {
      const updated = await locationDetails.mutateAsync({
        settlementId,
        locationIndex: index,
      });
      queryClient.invalidateQueries({
        queryKey: getListLibrarySettlementsQueryKey(),
      });
      const saved = updated.locations[index]?.details;
      if (saved) return saved;
    }
    return generateLocation.mutateAsync({
      data: {
        name: loc.name,
        type: loc.type,
        description: loc.description,
        context: settlementContext,
      },
    });
  };

  const stats: { label: string; value: string }[] = [
    { label: "Population", value: settlement.statistics.population },
    { label: "Government", value: settlement.statistics.government },
    { label: "Economy", value: settlement.statistics.economy },
    { label: "Defenses", value: settlement.statistics.defenses },
    { label: "Demographics", value: settlement.statistics.demographics },
    { label: "Notable Feature", value: settlement.statistics.notableFeature },
    { label: "Dangers", value: settlement.statistics.dangers },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
        {stats.map((s) => (
          <div key={s.label} className="text-sm">
            <span className="font-semibold">{s.label}: </span>
            <span className="text-muted-foreground">{s.value}</span>
          </div>
        ))}
      </div>

      {settlement.npcs.length > 0 && (
        <SettlementNpcList
          npcs={settlement.npcs}
          generateDetails={generateNpcDetails}
          saveNpc={saveNpc}
          promote={promote}
          promotingIndex={promotingIndex}
          onGeneratePortrait={
            settlementId
              ? (index) =>
                  npcPortrait.mutate(
                    { settlementId, npcIndex: index },
                    {
                      onSuccess: () =>
                        queryClient.invalidateQueries({
                          queryKey: getListLibrarySettlementsQueryKey(),
                        }),
                      onError: (err) =>
                        toast({
                          title: "Could not generate portrait",
                          description: aiErrorMessage(err),
                          variant: "destructive",
                        }),
                    },
                  )
              : undefined
          }
          portraitPendingIndex={
            npcPortrait.isPending &&
            npcPortrait.variables?.settlementId === settlementId
              ? (npcPortrait.variables?.npcIndex ?? null)
              : null
          }
        />
      )}

      {settlement.locations.length > 0 && (
        <SettlementLocationList
          locations={settlement.locations}
          generateDetails={generateLocationDetails}
        />
      )}

      {settlement.hooks.length > 0 && (
        <div className="space-y-1">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Story Hooks
          </h4>
          <ul className="list-disc list-inside text-sm space-y-0.5">
            {settlement.hooks.map((hook, i) => (
              <li key={i}>{hook}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function SettlementArt({ settlement }: { settlement: Settlement }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generateMap = useGenerateSettlementMap();
  const generateTown = useGenerateSettlementTownImage();
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null,
  );

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getListLibrarySettlementsQueryKey(),
    });

  const handleMap = () => {
    generateMap.mutate(
      { settlementId: settlement.id },
      {
        onSuccess: () => {
          toast({
            title: "Battle map generated",
            description: `Saved to your map library and added to ${settlement.name}.`,
          });
          invalidate();
          queryClient.invalidateQueries({
            queryKey: getListLibraryMapsQueryKey(),
          });
        },
        onError: (err) =>
          toast({
            title: "Could not generate map",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleTown = () => {
    generateTown.mutate(
      { settlementId: settlement.id },
      {
        onSuccess: () => {
          toast({ title: "Town image generated" });
          invalidate();
        },
        onError: (err) =>
          toast({
            title: "Could not generate town image",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const hasArt = Boolean(settlement.townImageUrl || settlement.mapPreviewUrl);

  return (
    <div className="border-t border-border pt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {!settlement.townImageUrl && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleTown}
            disabled={generateTown.isPending}
            className="gap-1"
          >
            {generateTown.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5" />
            )}
            {generateTown.isPending ? "Painting…" : "Generate town image"}
          </Button>
        )}
        {!settlement.mapId && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleMap}
            disabled={generateMap.isPending}
            className="gap-1"
          >
            {generateMap.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MapIcon className="w-3.5 h-3.5" />
            )}
            {generateMap.isPending ? "Painting…" : "Generate map"}
          </Button>
        )}
      </div>

      {hasArt && (
        <div className="grid grid-cols-2 gap-3">
          {settlement.townImageUrl && (
            <figure className="space-y-1">
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: settlement.townImageUrl as string,
                    alt: `${settlement.name} town illustration`,
                  })
                }
                className="block w-full overflow-hidden rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <AssetImage
                  src={settlement.townImageUrl}
                  alt={`${settlement.name} town illustration`}
                  className="aspect-video w-full object-cover transition-transform hover:scale-105"
                />
              </button>
              <figcaption className="text-xs text-muted-foreground">
                Town illustration
              </figcaption>
            </figure>
          )}
          {settlement.mapPreviewUrl && (
            <figure className="space-y-1">
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: settlement.mapPreviewUrl as string,
                    alt: `${settlement.name} battle map`,
                  })
                }
                className="block w-full overflow-hidden rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <AssetImage
                  src={settlement.mapPreviewUrl}
                  alt={`${settlement.name} battle map`}
                  className="aspect-video w-full object-cover transition-transform hover:scale-105"
                />
              </button>
              <figcaption className="text-xs text-muted-foreground">
                Battle map
              </figcaption>
            </figure>
          )}
        </div>
      )}

      <PortraitLightbox
        open={lightbox !== null}
        onOpenChange={(o) => {
          if (!o) setLightbox(null);
        }}
        src={lightbox?.src}
        alt={lightbox?.alt ?? ""}
      />
    </div>
  );
}

// --- Battle map generator + personal library -----------------------------

function MapGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: maps } = useListLibraryMaps({
    query: { queryKey: getListLibraryMapsQueryKey() },
  });
  const generate = useGenerateLibraryMap();
  const remove = useDeleteLibraryMap();

  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("3");
  const [size, setSize] = useState<"small" | "medium" | "large">("medium");
  const [environment, setEnvironment] = useState("");

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListLibraryMapsQueryKey() });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    "realms:map-library:collapsed",
  );
  const [mapSort, setMapSort] = usePersistedPref(
    "realms:map-library:sort",
    "date",
  );
  type MapItem = NonNullable<typeof maps>[number];
  const sortedMaps = sortLibrary<MapItem>(maps, mapSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
    name: (a, b) => cmpText(a.name, b.name),
  });
  const mapIds = sortedMaps.map((m) => m.id);

  const applyPreset = (v: MapPreset) => {
    setDescription(v.description);
    setSize(v.size);
    setEnvironment(v.environment ?? "");
  };
  const handleRandom = () => {
    const preset = randomItem(MAP_PRESETS).roll();
    setDescription(preset.description);
    setEnvironment(preset.environment ?? "");
    setSize(preset.size);
    setLevel(String(randomInt(1, 20)));
  };

  const handleGenerate = () => {
    if (!description.trim()) return;
    generate.mutate(
      {
        data: {
          description: description.trim(),
          level: parseInt(level) || 1,
          size,
          environment: environment.trim() || undefined,
        },
      },
      {
        onSuccess: (map) => {
          toast({
            title: "Battle map generated",
            description: `"${map.name}" saved to your map library.`,
          });
          invalidate();
        },
        onError: (err) =>
          toast({
            title: "Could not generate map",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <MapIcon className="w-5 h-5 text-primary" /> Map Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Describe a location and the AI paints a full battle map with a labeled
          layout, hidden monsters, and loot — saved to your personal library.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={MAP_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. A ruined goblin warren in a flooded cave system"
            className="min-h-[80px]"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Party Level</Label>
            <Input
              type="number"
              min={1}
              max={20}
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Size</Label>
            <Select
              value={size}
              onValueChange={(v) => setSize(v as "small" | "medium" | "large")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="small">Small (16×12)</SelectItem>
                <SelectItem value="medium">Medium (22×15)</SelectItem>
                <SelectItem value="large">Large (30×20)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <Label>Environment (optional)</Label>
          <Input
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
            placeholder="Override the inferred setting — cavern, forest, crypt..."
          />
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending || !description.trim()}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {generate.isPending ? "Painting the map…" : "Generate Map"}
        </Button>
        {generate.isPending && (
          <p className="text-xs text-muted-foreground">
            Designing the layout, painting the background, and conjuring monster
            art. This can take up to a minute.
          </p>
        )}
      </div>

      <div className="space-y-3">
        <LibraryHeader
          title="Map Library"
          ids={mapIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: mapSort,
            onChange: setMapSort,
            options: MAP_SORT_OPTIONS,
          }}
        />
        {maps?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved maps yet.
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {sortedMaps.map((map) => {
            const collapsed = isCollapsed(map.id);
            return (
              <div
                key={map.id}
                className="bg-card border border-border rounded-xl overflow-hidden shadow-sm"
              >
                {!collapsed &&
                  (map.backgroundUrl ? (
                    <AssetImage
                      src={map.backgroundUrl}
                      alt={map.name}
                      className="w-full aspect-video object-cover bg-muted"
                    />
                  ) : (
                    <div className="w-full aspect-video bg-muted flex items-center justify-center">
                      <MapIcon className="w-8 h-8 text-muted-foreground" />
                    </div>
                  ))}
                <div className="p-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="flex items-center gap-2 text-left min-w-0 flex-1 hover:text-foreground"
                    onClick={() => toggle(map.id)}
                    aria-expanded={!collapsed}
                  >
                    {collapsed ? (
                      <ChevronRight className="w-5 h-5 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-5 h-5 shrink-0 text-muted-foreground" />
                    )}
                    <span className="font-serif font-semibold truncate">
                      {map.name}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-8 h-8 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() =>
                      remove.mutate({ mapId: map.id }, { onSuccess: invalidate })
                    }
                  >
                    <Trash className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// --- Treasure hoard generator + personal library -------------------------

const TREASURE_TIERS = ["0-4", "5-10", "11-16", "17+"] as const;

function TreasureCoinLine({
  coins,
}: {
  coins: GeneratedTreasure["coins"];
}) {
  const parts: string[] = [];
  if (coins.pp) parts.push(`${coins.pp} pp`);
  if (coins.gp) parts.push(`${coins.gp} gp`);
  if (coins.ep) parts.push(`${coins.ep} ep`);
  if (coins.sp) parts.push(`${coins.sp} sp`);
  if (coins.cp) parts.push(`${coins.cp} cp`);
  return (
    <p className="text-sm">
      <span className="font-semibold">Coins: </span>
      {parts.length ? parts.join(", ") : "None"}
    </p>
  );
}

function TreasureDetails({ treasure }: { treasure: GeneratedTreasure }) {
  return (
    <div className="space-y-3 text-sm">
      <TreasureCoinLine coins={treasure.coins} />
      {treasure.gems.length > 0 && (
        <div>
          <p className="font-semibold">Gems</p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {treasure.gems.map((g, i) => (
              <li key={i}>
                {g.quantity > 1 ? `${g.quantity}× ` : ""}
                {g.name} ({g.value})
              </li>
            ))}
          </ul>
        </div>
      )}
      {treasure.artObjects.length > 0 && (
        <div>
          <p className="font-semibold">Art Objects</p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {treasure.artObjects.map((a, i) => (
              <li key={i}>
                {a.quantity > 1 ? `${a.quantity}× ` : ""}
                {a.name} ({a.value})
              </li>
            ))}
          </ul>
        </div>
      )}
      {treasure.magicItems.length > 0 && (
        <div>
          <p className="font-semibold">Magic Items</p>
          <ul className="space-y-1 pl-1 text-muted-foreground">
            {treasure.magicItems.map((m, i) => (
              <li key={i}>
                <span className="font-medium text-foreground">{m.name}</span>{" "}
                <span className="italic">({m.rarity})</span> — {m.description}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TreasureGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: treasures } = useListLibraryTreasures({
    query: { queryKey: getListLibraryTreasuresQueryKey() },
  });
  const generate = useGenerateLibraryTreasure();
  const save = useSaveLibraryTreasure();
  const remove = useDeleteLibraryTreasure();

  const [tier, setTier] = useState<(typeof TREASURE_TIERS)[number]>("0-4");
  const [partyLevel, setPartyLevel] = useState("");
  const [theme, setTheme] = useState("");
  const [draft, setDraft] = useState<GeneratedTreasure | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getListLibraryTreasuresQueryKey(),
    });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    "realms:treasure-library:collapsed",
  );
  const [treasureSort, setTreasureSort] = usePersistedPref(
    "realms:treasure-library:sort",
    "date",
  );
  type TreasureItem = NonNullable<typeof treasures>[number];
  const sortedTreasures = sortLibrary<TreasureItem>(treasures, treasureSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
    name: (a, b) => cmpText(a.name, b.name),
    tier: (a, b) =>
      cmpOrdinalDesc(TREASURE_TIER_ORDER, a.tier, b.tier) ||
      cmpText(a.name, b.name),
  });
  const treasureIds = sortedTreasures.map((t) => t.id);

  const applyPreset = (v: TreasurePreset) => {
    setTier(v.tier);
    setTheme(v.theme);
  };
  const handleRandom = () => {
    const preset = randomItem(TREASURE_PRESETS).roll();
    setTheme(preset.theme);
    setTier(preset.tier);
    setPartyLevel(String(randomInt(1, 20)));
  };

  const handleGenerate = () => {
    generate.mutate(
      {
        data: {
          tier,
          partyLevel: partyLevel ? parseInt(partyLevel) : undefined,
          theme: theme || undefined,
        },
      },
      {
        onSuccess: (t) => setDraft(t as GeneratedTreasure),
        onError: (err) =>
          toast({
            title: "Could not generate treasure",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    save.mutate(
      { data: { ...draft } },
      {
        onSuccess: () => {
          toast({ title: `${draft.name} saved to library` });
          setDraft(null);
          invalidate();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <Coins className="w-5 h-5 text-primary" /> Treasure Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Roll up a treasure hoard scaled to a challenge tier.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={TREASURE_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Challenge Tier</Label>
            <Select
              value={tier}
              onValueChange={(v) =>
                setTier(v as (typeof TREASURE_TIERS)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TREASURE_TIERS.map((t) => (
                  <SelectItem key={t} value={t}>
                    CR {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Party Level (optional)</Label>
            <Input
              type="number"
              min={1}
              value={partyLevel}
              onChange={(e) => setPartyLevel(e.target.value)}
              placeholder="e.g. 5"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Theme (optional)</Label>
          <Input
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            placeholder="e.g. A drowned pirate's cache"
          />
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Treasure
        </Button>
      </div>

      {draft && (
        <div className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-bold text-lg">
              {draft.name}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                (CR {draft.tier})
              </span>
            </h3>
            <div className="flex flex-col gap-2 shrink-0">
              <Button
                size="sm"
                onClick={handleSaveDraft}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
          <TreasureDetails treasure={draft} />
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Treasure Library"
          ids={treasureIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: treasureSort,
            onChange: setTreasureSort,
            options: TREASURE_SORT_OPTIONS,
          }}
        />
        {treasures?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved treasure hoards yet.
          </p>
        )}
        {sortedTreasures.map((treasure) => (
          <CollapsibleItemCard
            key={treasure.id}
            collapsed={isCollapsed(treasure.id)}
            onToggle={() => toggle(treasure.id)}
            title={
              <h3 className="font-serif font-bold text-lg">
                {treasure.name}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  (CR {treasure.tier})
                </span>
              </h3>
            }
            action={
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-muted-foreground hover:text-destructive"
                onClick={() =>
                  remove.mutate(
                    { treasureId: treasure.id },
                    { onSuccess: invalidate },
                  )
                }
              >
                <Trash className="w-4 h-4" />
              </Button>
            }
          >
            <TreasureDetails treasure={treasure as GeneratedTreasure} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

// --- Trap & hazard generator + personal library --------------------------

const TRAP_SEVERITIES = ["setback", "dangerous", "deadly"] as const;

function TrapDetails({ trap }: { trap: GeneratedTrap }) {
  const rows: [string, string][] = [
    ["Category", trap.category],
    ["Severity", trap.severity],
    ["Trigger", trap.trigger],
    ["Effect", trap.effect],
    ["Save / Attack", trap.saveDcOrAttack],
    ["Damage", trap.damage],
    ["Detection", trap.detection],
    ["Countermeasures", trap.countermeasures],
    ["Scaling", trap.scaling],
  ];
  return (
    <dl className="space-y-2 text-sm">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="font-semibold">{label}</dt>
          <dd className="text-muted-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TrapGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: traps } = useListLibraryTraps({
    query: { queryKey: getListLibraryTrapsQueryKey() },
  });
  const generate = useGenerateLibraryTrap();
  const save = useSaveLibraryTrap();
  const remove = useDeleteLibraryTrap();

  const [prompt, setPrompt] = useState("");
  const [severity, setSeverity] = useState<
    (typeof TRAP_SEVERITIES)[number]
  >("dangerous");
  const [partyLevel, setPartyLevel] = useState("");
  const [draft, setDraft] = useState<GeneratedTrap | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListLibraryTrapsQueryKey() });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    "realms:trap-library:collapsed",
  );
  const [trapSort, setTrapSort] = usePersistedPref(
    "realms:trap-library:sort",
    "date",
  );
  type TrapItem = NonNullable<typeof traps>[number];
  const sortedTraps = sortLibrary<TrapItem>(traps, trapSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
    name: (a, b) => cmpText(a.name, b.name),
    severity: (a, b) =>
      cmpOrdinalDesc(TRAP_SEVERITY_ORDER, a.severity, b.severity) ||
      cmpText(a.name, b.name),
  });
  const trapIds = sortedTraps.map((t) => t.id);

  const applyPreset = (v: TrapPreset) => {
    setPrompt(v.prompt);
    setSeverity(v.severity);
  };
  const handleRandom = () => {
    const preset = randomItem(TRAP_PRESETS).roll();
    setPrompt(preset.prompt);
    setSeverity(preset.severity);
    setPartyLevel(String(randomInt(1, 20)));
  };

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    generate.mutate(
      {
        data: {
          prompt,
          severity,
          partyLevel: partyLevel ? parseInt(partyLevel) : undefined,
        },
      },
      {
        onSuccess: (t) => setDraft(t as GeneratedTrap),
        onError: (err) =>
          toast({
            title: "Could not generate trap",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    save.mutate(
      { data: { ...draft } },
      {
        onSuccess: () => {
          toast({ title: `${draft.name} saved to library` });
          setDraft(null);
          invalidate();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-primary" /> Trap Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Design a trap or hazard with triggers, effects, and countermeasures.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={TRAP_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="space-y-2">
          <Label>Prompt</Label>
          <Input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. A collapsing bridge over a lava chasm"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Severity</Label>
            <Select
              value={severity}
              onValueChange={(v) =>
                setSeverity(v as (typeof TRAP_SEVERITIES)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRAP_SEVERITIES.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Party Level (optional)</Label>
            <Input
              type="number"
              min={1}
              value={partyLevel}
              onChange={(e) => setPartyLevel(e.target.value)}
              placeholder="e.g. 5"
            />
          </div>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending || !prompt.trim()}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Trap
        </Button>
      </div>

      {draft && (
        <div className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-bold text-lg">{draft.name}</h3>
            <div className="flex flex-col gap-2 shrink-0">
              <Button
                size="sm"
                onClick={handleSaveDraft}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
          <TrapDetails trap={draft} />
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Trap Library"
          ids={trapIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: trapSort,
            onChange: setTrapSort,
            options: TRAP_SORT_OPTIONS,
          }}
        />
        {traps?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved traps yet.
          </p>
        )}
        {sortedTraps.map((trap) => (
          <CollapsibleItemCard
            key={trap.id}
            collapsed={isCollapsed(trap.id)}
            onToggle={() => toggle(trap.id)}
            title={<h3 className="font-serif font-bold text-lg">{trap.name}</h3>}
            action={
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-muted-foreground hover:text-destructive"
                onClick={() =>
                  remove.mutate({ trapId: trap.id }, { onSuccess: invalidate })
                }
              >
                <Trash className="w-4 h-4" />
              </Button>
            }
          >
            <TrapDetails trap={trap as GeneratedTrap} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

// --- Random table generator + personal library ---------------------------

const TABLE_TYPES = ["random-encounter", "travel-event", "weather"] as const;
const TABLE_DICE = [8, 12, 20] as const;

const TABLE_TYPE_LABELS: Record<(typeof TABLE_TYPES)[number], string> = {
  "random-encounter": "Random Encounter",
  "travel-event": "Travel Event",
  weather: "Weather",
};

function TableDetails({ table }: { table: GeneratedTable }) {
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        {TABLE_TYPE_LABELS[
          table.tableType as (typeof TABLE_TYPES)[number]
        ] ?? table.tableType}{" "}
        · d{table.dieSize} · {table.region}
      </p>
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-border">
            <th className="py-1 pr-3 font-semibold w-16">Roll</th>
            <th className="py-1 font-semibold">Result</th>
          </tr>
        </thead>
        <tbody>
          {table.entries.map((e, i) => (
            <tr key={i} className="border-b border-border/50 last:border-0">
              <td className="py-1 pr-3 font-mono text-muted-foreground align-top">
                {e.roll}
              </td>
              <td className="py-1">{e.result}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TableGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: tables } = useListLibraryTables({
    query: { queryKey: getListLibraryTablesQueryKey() },
  });
  const generate = useGenerateLibraryTable();
  const save = useSaveLibraryTable();
  const remove = useDeleteLibraryTable();

  const [region, setRegion] = useState("");
  const [tableType, setTableType] = useState<
    (typeof TABLE_TYPES)[number]
  >("random-encounter");
  const [dieSize, setDieSize] = useState<(typeof TABLE_DICE)[number]>(12);
  const [draft, setDraft] = useState<GeneratedTable | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListLibraryTablesQueryKey() });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    "realms:table-library:collapsed",
  );
  const [tableSort, setTableSort] = usePersistedPref(
    "realms:table-library:sort",
    "date",
  );
  type TableItem = NonNullable<typeof tables>[number];
  const sortedTables = sortLibrary<TableItem>(tables, tableSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
    name: (a, b) => cmpText(a.name, b.name),
    type: (a, b) =>
      cmpText(a.tableType, b.tableType) || cmpText(a.name, b.name),
  });
  const tableIds = sortedTables.map((t) => t.id);

  const applyPreset = (v: TablePreset) => {
    setRegion(v.region);
    setTableType(v.tableType);
  };
  const handleRandom = () => {
    const preset = randomItem(TABLE_PRESETS).roll();
    setRegion(preset.region);
    setTableType(preset.tableType);
    setDieSize(randomItem(TABLE_DIE_VALUES));
  };

  const handleGenerate = () => {
    if (!region.trim()) return;
    generate.mutate(
      { data: { region, tableType, dieSize } },
      {
        onSuccess: (t) => setDraft(t as GeneratedTable),
        onError: (err) =>
          toast({
            title: "Could not generate table",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    save.mutate(
      { data: { ...draft } },
      {
        onSuccess: () => {
          toast({ title: `${draft.name} saved to library` });
          setDraft(null);
          invalidate();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <Dices className="w-5 h-5 text-primary" /> Random Table Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Build a rollable table for encounters, travel events, or weather.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={TABLE_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="space-y-2">
          <Label>Region / Context</Label>
          <Input
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="e.g. The Stonefang mountain passes"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Table Type</Label>
            <Select
              value={tableType}
              onValueChange={(v) =>
                setTableType(v as (typeof TABLE_TYPES)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TABLE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {TABLE_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Die Size</Label>
            <Select
              value={String(dieSize)}
              onValueChange={(v) =>
                setDieSize(parseInt(v) as (typeof TABLE_DICE)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TABLE_DICE.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    d{d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending || !region.trim()}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Table
        </Button>
      </div>

      {draft && (
        <div className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-bold text-lg">{draft.name}</h3>
            <div className="flex flex-col gap-2 shrink-0">
              <Button
                size="sm"
                onClick={handleSaveDraft}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
          <TableDetails table={draft} />
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Table Library"
          ids={tableIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: tableSort,
            onChange: setTableSort,
            options: TABLE_SORT_OPTIONS,
          }}
        />
        {tables?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved tables yet.
          </p>
        )}
        {sortedTables.map((table) => (
          <CollapsibleItemCard
            key={table.id}
            collapsed={isCollapsed(table.id)}
            onToggle={() => toggle(table.id)}
            title={<h3 className="font-serif font-bold text-lg">{table.name}</h3>}
            action={
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-muted-foreground hover:text-destructive"
                onClick={() =>
                  remove.mutate(
                    { tableId: table.id },
                    { onSuccess: invalidate },
                  )
                }
              >
                <Trash className="w-4 h-4" />
              </Button>
            }
          >
            <TableDetails table={table as GeneratedTable} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

// --- Quest / adventure-arc generator + personal library ------------------

function QuestDetails({ quest }: { quest: GeneratedQuest }) {
  return (
    <div className="space-y-3 text-sm">
      <p>
        <span className="font-semibold">Hook: </span>
        {quest.hook}
      </p>
      <p>
        <span className="font-semibold">Antagonist: </span>
        {quest.antagonist}
      </p>
      <div>
        <p className="font-semibold">Stages</p>
        <ol className="list-decimal pl-5 space-y-2 text-muted-foreground">
          {quest.stages.map((s, i) => (
            <li key={i}>
              <span className="font-medium text-foreground">{s.title}</span>
              <p className="italic">{s.objective}</p>
              {s.beats.length > 0 && (
                <ul className="list-disc pl-5">
                  {s.beats.map((b, j) => (
                    <li key={j}>{b}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
      {quest.rewards.length > 0 && (
        <div>
          <p className="font-semibold">Rewards</p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {quest.rewards.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function QuestGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: quests } = useListLibraryQuests({
    query: { queryKey: getListLibraryQuestsQueryKey() },
  });
  const generate = useGenerateLibraryQuest();
  const save = useSaveLibraryQuest();
  const remove = useDeleteLibraryQuest();

  const [premise, setPremise] = useState("");
  const [partyLevel, setPartyLevel] = useState("");
  const [tone, setTone] = useState("");
  const [draft, setDraft] = useState<GeneratedQuest | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListLibraryQuestsQueryKey() });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    "realms:quest-library:collapsed",
  );
  const [questSort, setQuestSort] = usePersistedPref(
    "realms:quest-library:sort",
    "date",
  );
  type QuestItem = NonNullable<typeof quests>[number];
  const sortedQuests = sortLibrary<QuestItem>(quests, questSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.title, b.title),
    name: (a, b) => cmpText(a.title, b.title),
  });
  const questIds = sortedQuests.map((q) => q.id);

  const applyPreset = (v: QuestPreset) => {
    setPremise(v.premise);
    setTone(v.tone ?? "");
  };
  const handleRandom = () => {
    const preset = randomItem(QUEST_PRESETS).roll();
    setPremise(preset.premise);
    setTone(preset.tone ?? "");
    setPartyLevel(String(randomInt(1, 20)));
  };

  const handleGenerate = () => {
    if (!premise.trim()) return;
    generate.mutate(
      {
        data: {
          premise,
          partyLevel: partyLevel ? parseInt(partyLevel) : undefined,
          tone: tone || undefined,
        },
      },
      {
        onSuccess: (q) => setDraft(q as GeneratedQuest),
        onError: (err) =>
          toast({
            title: "Could not generate quest",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    save.mutate(
      { data: { ...draft } },
      {
        onSuccess: () => {
          toast({ title: `${draft.title} saved to library` });
          setDraft(null);
          invalidate();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <ScrollText className="w-5 h-5 text-primary" /> Quest Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Spin up a multi-stage adventure arc with hooks, stages, and rewards.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={QUEST_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="space-y-2">
          <Label>Premise</Label>
          <Textarea
            value={premise}
            onChange={(e) => setPremise(e.target.value)}
            placeholder="e.g. A cult is summoning a star-spawn beneath the city"
            rows={3}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Party Level (optional)</Label>
            <Input
              type="number"
              min={1}
              value={partyLevel}
              onChange={(e) => setPartyLevel(e.target.value)}
              placeholder="e.g. 5"
            />
          </div>
          <div className="space-y-2">
            <Label>Tone (optional)</Label>
            <Input
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="Grimdark, heroic..."
            />
          </div>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending || !premise.trim()}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Quest
        </Button>
      </div>

      {draft && (
        <div className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-bold text-lg">{draft.title}</h3>
            <div className="flex flex-col gap-2 shrink-0">
              <Button
                size="sm"
                onClick={handleSaveDraft}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
          <QuestDetails quest={draft} />
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Quest Library"
          ids={questIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: questSort,
            onChange: setQuestSort,
            options: QUEST_SORT_OPTIONS,
          }}
        />
        {quests?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved quests yet.
          </p>
        )}
        {sortedQuests.map((quest) => (
          <CollapsibleItemCard
            key={quest.id}
            collapsed={isCollapsed(quest.id)}
            onToggle={() => toggle(quest.id)}
            title={
              <h3 className="font-serif font-bold text-lg">{quest.title}</h3>
            }
            action={
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-muted-foreground hover:text-destructive"
                onClick={() =>
                  remove.mutate(
                    { questId: quest.id },
                    { onSuccess: invalidate },
                  )
                }
              >
                <Trash className="w-4 h-4" />
              </Button>
            }
          >
            <QuestDetails quest={quest as GeneratedQuest} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

const PUZZLE_DIFFICULTIES = ["easy", "medium", "hard"] as const;
const PUZZLE_TYPES = [
  "riddle",
  "mechanical",
  "logic",
  "environmental",
  "magical",
] as const;

function PuzzleDetails({ puzzle }: { puzzle: GeneratedPuzzle }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <span className="px-2 py-0.5 rounded-md bg-muted text-xs font-medium capitalize">
          {puzzle.puzzleType}
        </span>
        <span className="px-2 py-0.5 rounded-md bg-muted text-xs font-medium capitalize">
          {puzzle.difficulty}
        </span>
      </div>
      <p>
        <span className="font-semibold">Setup: </span>
        {puzzle.setup}
      </p>
      <p>
        <span className="font-semibold">Solution: </span>
        {puzzle.solution}
      </p>
      {puzzle.hints.length > 0 && (
        <div>
          <p className="font-semibold">Hints</p>
          <ol className="list-decimal pl-5 text-muted-foreground">
            {puzzle.hints.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
        </div>
      )}
      {puzzle.skillChecks.length > 0 && (
        <div>
          <p className="font-semibold">Skill Checks</p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {puzzle.skillChecks.map((c, i) => (
              <li key={i}>
                <span className="font-medium text-foreground">
                  {c.skill} (DC {c.dc})
                </span>
                {c.purpose ? ` — ${c.purpose}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p>
        <span className="font-semibold">Success: </span>
        {puzzle.successOutcome}
      </p>
      <p>
        <span className="font-semibold">Failure: </span>
        {puzzle.failureConsequence}
      </p>
    </div>
  );
}

function PuzzleGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: puzzles } = useListLibraryPuzzles({
    query: { queryKey: getListLibraryPuzzlesQueryKey() },
  });
  const generate = useGenerateLibraryPuzzle();
  const save = useSaveLibraryPuzzle();
  const remove = useDeleteLibraryPuzzle();

  const [prompt, setPrompt] = useState("");
  const [difficulty, setDifficulty] = useState<
    (typeof PUZZLE_DIFFICULTIES)[number]
  >("medium");
  const [puzzleType, setPuzzleType] = useState<
    (typeof PUZZLE_TYPES)[number]
  >("riddle");
  const [draft, setDraft] = useState<GeneratedPuzzle | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getListLibraryPuzzlesQueryKey(),
    });
  const { isCollapsed, toggle, setAll } = useCollapseState(
    "realms:puzzle-library:collapsed",
  );
  const [puzzleSort, setPuzzleSort] = usePersistedPref(
    "realms:puzzle-library:sort",
    "date",
  );
  type PuzzleItem = NonNullable<typeof puzzles>[number];
  const sortedPuzzles = sortLibrary<PuzzleItem>(puzzles, puzzleSort, {
    date: (a, b) => cmpDateDesc(a, b) || cmpText(a.name, b.name),
    name: (a, b) => cmpText(a.name, b.name),
    difficulty: (a, b) =>
      cmpOrdinalDesc(PUZZLE_DIFFICULTY_ORDER, a.difficulty, b.difficulty) ||
      cmpText(a.name, b.name),
  });
  const puzzleIds = sortedPuzzles.map((p) => p.id);

  const applyPreset = (v: PuzzlePreset) => {
    setPrompt(v.prompt);
    setDifficulty(v.difficulty);
    setPuzzleType(v.puzzleType);
  };
  const handleRandom = () => {
    const preset = randomItem(PUZZLE_PRESETS).roll();
    setPrompt(preset.prompt);
    setDifficulty(preset.difficulty);
    setPuzzleType(preset.puzzleType);
  };

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    generate.mutate(
      {
        data: { prompt, difficulty, puzzleType },
      },
      {
        onSuccess: (p) => setDraft(p as GeneratedPuzzle),
        onError: (err) =>
          toast({
            title: "Could not generate puzzle",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    save.mutate(
      { data: { ...draft } },
      {
        onSuccess: () => {
          toast({ title: `${draft.name} saved to library` });
          setDraft(null);
          invalidate();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <PuzzleIcon className="w-5 h-5 text-primary" /> Puzzle Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Spin up a ready-to-run puzzle with hints, skill checks, and outcomes.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
        <PresetBar
          presets={PUZZLE_PRESETS}
          onPreset={applyPreset}
          onRandom={handleRandom}
        />
        <div className="space-y-2">
          <Label>Prompt</Label>
          <Input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. A stone sphinx bars the door until its riddle is answered"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Difficulty</Label>
            <Select
              value={difficulty}
              onValueChange={(v) =>
                setDifficulty(v as (typeof PUZZLE_DIFFICULTIES)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PUZZLE_DIFFICULTIES.map((d) => (
                  <SelectItem key={d} value={d} className="capitalize">
                    {d.charAt(0).toUpperCase() + d.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Type</Label>
            <Select
              value={puzzleType}
              onValueChange={(v) =>
                setPuzzleType(v as (typeof PUZZLE_TYPES)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PUZZLE_TYPES.map((t) => (
                  <SelectItem key={t} value={t} className="capitalize">
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generate.isPending || !prompt.trim()}
          className="gap-2"
        >
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Puzzle
        </Button>
      </div>

      {draft && (
        <div className="bg-primary/5 border border-primary/30 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-bold text-lg">{draft.name}</h3>
            <div className="flex flex-col gap-2 shrink-0">
              <Button
                size="sm"
                onClick={handleSaveDraft}
                disabled={save.isPending}
                className="gap-1"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
          <PuzzleDetails puzzle={draft} />
        </div>
      )}

      <div className="space-y-3">
        <LibraryHeader
          title="Puzzle Library"
          ids={puzzleIds}
          isCollapsed={isCollapsed}
          setAll={setAll}
          sort={{
            value: puzzleSort,
            onChange: setPuzzleSort,
            options: PUZZLE_SORT_OPTIONS,
          }}
        />
        {puzzles?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved puzzles yet.
          </p>
        )}
        {sortedPuzzles.map((puzzle) => (
          <CollapsibleItemCard
            key={puzzle.id}
            collapsed={isCollapsed(puzzle.id)}
            onToggle={() => toggle(puzzle.id)}
            title={
              <h3 className="font-serif font-bold text-lg">{puzzle.name}</h3>
            }
            action={
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-muted-foreground hover:text-destructive"
                onClick={() =>
                  remove.mutate(
                    { puzzleId: puzzle.id },
                    { onSuccess: invalidate },
                  )
                }
              >
                <Trash className="w-4 h-4" />
              </Button>
            }
          >
            <PuzzleDetails puzzle={puzzle as GeneratedPuzzle} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}
