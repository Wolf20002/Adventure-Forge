import { useState } from "react";
import {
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
  useGenerateArt,
  useGenerateMagicItem,
  useCreateCompendiumEntry,
  useDeleteCompendiumEntry,
  getListCompendiumQueryKey,
  type GeneratedMagicItem,
} from "@workspace/api-client-react";
import {
  useInfiniteCompendium,
  useInfiniteScrollSentinel,
} from "@/components/compendium/use-infinite-compendium";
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
  Trash,
  Save,
  Sparkles,
  Loader2,
  Coins,
  AlertTriangle,
  Dices,
  ScrollText,
  Puzzle as PuzzleIcon,
  Wand2,
} from "lucide-react";
import { ArtThumb } from "@/components/art-thumb";
import { PortraitLightbox } from "@/components/portrait-lightbox";
import { FavoriteToggle } from "@/components/favorite-toggle";
import {
  aiErrorMessage,
  PresetBar,
  randomItem,
  randomInt,
  TREASURE_PRESETS,
  TRAP_PRESETS,
  TABLE_PRESETS,
  TABLE_DIE_VALUES,
  QUEST_PRESETS,
  PUZZLE_PRESETS,
  MAGIC_ITEM_PRESETS,
  type TreasurePreset,
  type TrapPreset,
  type TablePreset,
  type QuestPreset,
  type PuzzlePreset,
} from "./generator-presets";
import {
  useCollapseState,
  CollapsibleItemCard,
  LibraryHeader,
  usePersistedPref,
  sortLibrary,
  cmpDateDesc,
  cmpText,
  cmpOrdinalDesc,
  type SortOption,
  DATE_SORT,
  NAME_SORT,
  TITLE_SORT,
} from "./collapsible-library";

// --- Sort options + ordinal orders (per tab) -----------------------------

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

// --- Magic item forge (saves to homebrew compendium) ---------------------

const MAGIC_ITEM_RARITIES = [
  "common",
  "uncommon",
  "rare",
  "very rare",
  "legendary",
  "artifact",
];

export function MagicItemGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generate = useGenerateMagicItem();
  const art = useGenerateArt();
  const save = useCreateCompendiumEntry();
  const {
    list: savedItems,
    hasNextPage: itemsHasNextPage,
    isFetchingNextPage: itemsFetchingNextPage,
    fetchNextPage: itemsFetchNextPage,
  } = useInfiniteCompendium("magic-items", { source: "homebrew" });
  const itemsSentinelRef = useInfiniteScrollSentinel({
    hasNextPage: itemsHasNextPage,
    isFetchingNextPage: itemsFetchingNextPage,
    fetchNextPage: itemsFetchNextPage,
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
  type SavedMagicItem = (typeof savedItems)[number];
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
        {savedItems.length === 0 && (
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
              <>
                <FavoriteToggle
                  type="compendium"
                  category="magic-items"
                  refId={item.id}
                  name={item.name}
                />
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
              </>
            }
          >
            {item.summary && (
              <p className="text-sm capitalize text-muted-foreground">
                {item.summary}
              </p>
            )}
          </CollapsibleItemCard>
        ))}
        {itemsHasNextPage && (
          <div ref={itemsSentinelRef} className="flex justify-center py-4 text-muted-foreground">
            {itemsFetchingNextPage && <Loader2 className="w-5 h-5 animate-spin" />}
          </div>
        )}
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

// --- Treasure generator + personal library -------------------------------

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

export function TreasureGenerator() {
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
              <>
                <FavoriteToggle
                  type="treasure"
                  refId={treasure.id}
                  name={treasure.name}
                />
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
              </>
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

export function TrapGenerator() {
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
              <>
                <FavoriteToggle
                  type="trap"
                  refId={trap.id}
                  name={trap.name}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-8 h-8 text-muted-foreground hover:text-destructive"
                  onClick={() =>
                    remove.mutate(
                      { trapId: trap.id },
                      { onSuccess: invalidate },
                    )
                  }
                >
                  <Trash className="w-4 h-4" />
                </Button>
              </>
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

export function TableGenerator() {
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
              <>
                <FavoriteToggle
                  type="table"
                  refId={table.id}
                  name={table.name}
                />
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
              </>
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

export function QuestGenerator() {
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
              <>
                <FavoriteToggle
                  type="quest"
                  refId={quest.id}
                  name={quest.title}
                />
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
              </>
            }
          >
            <QuestDetails quest={quest as GeneratedQuest} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}

// --- Puzzle generator + personal library ---------------------------------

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

export function PuzzleGenerator() {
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
              <>
                <FavoriteToggle
                  type="puzzle"
                  refId={puzzle.id}
                  name={puzzle.name}
                />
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
              </>
            }
          >
            <PuzzleDetails puzzle={puzzle as GeneratedPuzzle} />
          </CollapsibleItemCard>
        ))}
      </div>
    </div>
  );
}
