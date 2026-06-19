import { useState } from "react";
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
  getListLibraryNpcsQueryKey,
  getListLibraryEncountersQueryKey,
  getListLibraryHooksQueryKey,
  getListLibrarySettlementsQueryKey,
  getListLibraryMapsQueryKey,
  type Settlement,
  useGenerateArt,
  useGenerateLibraryNpcPortrait,
  useGenerateSettlementNpcPortrait,
  useGenerateSettlementNpcDetails,
  useGenerateSettlementLocationDetails,
  useGenerateEncounterMonsterArt,
  type GeneratedLocationDetail,
  type Npc,
  type AdventureHook,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useHomebrewPref } from "@/lib/use-homebrew-pref";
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
  Wand2,
} from "lucide-react";
import { ArtThumb } from "@/components/art-thumb";
import {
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
  aiErrorMessage,
  PresetBar,
  randomItem,
  randomInt,
  NPC_PRESETS,
  ENCOUNTER_PRESETS,
  HOOK_PRESETS,
  SETTLEMENT_PRESETS,
  MAP_PRESETS,
  type NpcPreset,
  type EncounterPreset,
  type HookPreset,
  type SettlementPreset,
  type MapPreset,
} from "./generator-presets";
import {
  MagicItemGenerator,
  TreasureGenerator,
  TrapGenerator,
  TableGenerator,
  QuestGenerator,
  PuzzleGenerator,
} from "./library-generators";
import {
  useCollapseState,
  CollapsibleItemCard,
  LibraryHeader,
  usePersistedPref,
  sortLibrary,
  cmpDateDesc,
  cmpText,
  parseChallengeRating,
  ordinalIndex,
  cmpOrdinalDesc,
  type SortOption,
  DATE_SORT,
  NAME_SORT,
  TITLE_SORT,
} from "./collapsible-library";
import { PortraitLightbox } from "@/components/portrait-lightbox";
import { AssetImage } from "@/components/asset-image";
import { FavoriteToggle } from "@/components/favorite-toggle";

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

export function DmToolsPanel({
  initialSection,
}: {
  initialSection?: Section;
} = {}) {
  const [section, setSection] = useState<Section>(initialSection ?? "npc");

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

// --- Sort options (per tab) ----------------------------------------------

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
  const [includeHomebrew, setHomebrew] = useHomebrewPref();
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null,
  );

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
          includeHomebrew,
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
        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <Switch
            checked={includeHomebrew}
            onCheckedChange={setHomebrew}
            aria-label="Include homebrew content"
          />
          Include homebrew content
        </label>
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
                onView={
                  draft.portraitUrl
                    ? () =>
                        setLightbox({
                          src: draft.portraitUrl as string,
                          alt: `${draft.name} portrait`,
                        })
                    : undefined
                }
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
                <FavoriteToggle type="npc" refId={npc.id} name={npc.name} />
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
              onView={
                npc.portraitUrl
                  ? () =>
                      setLightbox({
                        src: npc.portraitUrl as string,
                        alt: `${npc.name} portrait`,
                      })
                  : undefined
              }
            />
            <NpcDetails npc={npc as GeneratedNpc} source={npc.source} />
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
                <FavoriteToggle
                  type="encounter"
                  refId={enc.id}
                  name={enc.name}
                />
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
              <>
                <FavoriteToggle
                  type="hook"
                  refId={hook.id}
                  name={hook.title}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-8 h-8 text-muted-foreground hover:text-destructive"
                  onClick={() =>
                    remove.mutate(
                      { hookId: hook.id },
                      { onSuccess: invalidate },
                    )
                  }
                >
                  <Trash className="w-4 h-4" />
                </Button>
              </>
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
  const [includeHomebrew, setHomebrew] = useHomebrewPref();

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
      { data: { description, size, includeHomebrew } },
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
        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <Switch
            checked={includeHomebrew}
            onCheckedChange={setHomebrew}
            aria-label="Include homebrew content"
          />
          Include homebrew content
        </label>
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
              <>
                <FavoriteToggle
                  type="settlement"
                  refId={settlement.id}
                  name={settlement.name}
                />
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
              </>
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
            description: `Added to ${settlement.name}.`,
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
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null,
  );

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
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          src: map.backgroundUrl as string,
                          alt: map.name,
                        })
                      }
                      className="block w-full focus:outline-none focus:ring-2 focus:ring-ring focus:ring-inset"
                      aria-label={`View ${map.name} full size`}
                    >
                      <AssetImage
                        src={map.backgroundUrl}
                        alt={map.name}
                        className="w-full aspect-video object-cover bg-muted transition-transform hover:scale-105"
                      />
                    </button>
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
                  <div className="flex items-center gap-1 shrink-0">
                    <FavoriteToggle
                      type="map"
                      refId={map.id}
                      name={map.name}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-8 h-8 text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        remove.mutate(
                          { mapId: map.id },
                          { onSuccess: invalidate },
                        )
                      }
                    >
                      <Trash className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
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
