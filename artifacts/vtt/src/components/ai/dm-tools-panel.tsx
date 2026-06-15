import { useState } from "react";
import {
  useListLibraryNpcs,
  useGenerateLibraryNpc,
  useSaveLibraryNpc,
  useDeleteLibraryNpc,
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
  useListLibraryMaps,
  useGenerateLibraryMap,
  useDeleteLibraryMap,
  getListLibraryNpcsQueryKey,
  getListLibraryEncountersQueryKey,
  getListLibraryHooksQueryKey,
  getListLibrarySettlementsQueryKey,
  getListLibraryMapsQueryKey,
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
  Castle,
} from "lucide-react";
import {
  aiErrorMessage,
  NpcDetails,
  HookCard,
  SETTLEMENT_SIZES,
  SETTLEMENT_TO_MAP_SIZE,
  type GeneratedNpc,
  type GeneratedEncounter,
  type GeneratedHook,
  type GeneratedSettlement,
  type SettlementSize,
} from "./ai-tools-panel";

type Section = "npc" | "encounter" | "hooks" | "settlement" | "map";

export function DmToolsPanel() {
  const [section, setSection] = useState<Section>("npc");

  const tabs: { key: Section; label: string; icon: typeof UserPlus }[] = [
    { key: "npc", label: "NPCs", icon: UserPlus },
    { key: "encounter", label: "Encounter", icon: Swords },
    { key: "hooks", label: "Hooks", icon: Lightbulb },
    { key: "settlement", label: "Settlement", icon: Castle },
    { key: "map", label: "Map", icon: MapIcon },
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
      </div>
    </div>
  );
}

// --- NPC Generator + personal library ------------------------------------

function NpcGenerator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: npcs } = useListLibraryNpcs({
    query: { queryKey: getListLibraryNpcsQueryKey() },
  });
  const generate = useGenerateLibraryNpc();
  const save = useSaveLibraryNpc();
  const remove = useDeleteLibraryNpc();

  const [prompt, setPrompt] = useState("");
  const [locationType, setLocationType] = useState("");
  const [tone, setTone] = useState("");
  const [draft, setDraft] = useState<GeneratedNpc | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListLibraryNpcsQueryKey() });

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
            <NpcDetails npc={draft} />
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
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          NPC Library
        </h3>
        {npcs?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved NPCs yet.
          </p>
        )}
        {npcs?.map((npc) => (
          <div
            key={npc.id}
            className="bg-card border border-border rounded-xl p-4 shadow-sm flex items-start justify-between gap-2"
          >
            <NpcDetails npc={npc as GeneratedNpc} source={npc.source} />
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 text-muted-foreground hover:text-destructive shrink-0"
              onClick={() =>
                remove.mutate({ npcId: npc.id }, { onSuccess: invalidate })
              }
            >
              <Trash className="w-4 h-4" />
            </Button>
          </div>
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
          <EncounterBody encounter={result} />
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Encounter Library
        </h3>
        {encounters?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved encounters yet.
          </p>
        )}
        {encounters?.map((enc) => (
          <div
            key={enc.id}
            className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-serif font-bold text-lg">{enc.name}</h3>
              <div className="flex items-center gap-2 shrink-0">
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
              </div>
            </div>
            <EncounterBody encounter={enc as GeneratedEncounter} />
          </div>
        ))}
      </div>
    </div>
  );
}

function EncounterBody({ encounter }: { encounter: GeneratedEncounter }) {
  return (
    <>
      <p className="text-sm text-muted-foreground italic">{encounter.flavor}</p>
      <div className="space-y-1">
        {encounter.monsters.map((m, i) => (
          <div
            key={`${m.name}-${i}`}
            className="flex items-center justify-between text-sm bg-muted/30 rounded px-3 py-1.5"
          >
            <span className="font-medium">{m.name}</span>
            <span className="font-mono text-muted-foreground">
              CR {m.challengeRating} x{m.count}
            </span>
          </div>
        ))}
      </div>
      <p className="text-sm">
        <span className="font-semibold">Tactics: </span>
        {encounter.tactics}
      </p>
    </>
  );
}

// --- Adventure hook board + personal library -----------------------------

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
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Saved Hooks
        </h3>
        {hooks?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved hooks yet.
          </p>
        )}
        {hooks?.map((hook) => (
          <HookCard
            key={hook.id}
            hook={hook}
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
          />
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
              <GenerateMapButton settlement={draft} />
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
          </div>
          <LibrarySettlementDetails settlement={draft} />
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Settlement Library
        </h3>
        {settlements?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved settlements yet.
          </p>
        )}
        {settlements?.map((settlement) => (
          <div
            key={settlement.id}
            className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-serif font-bold text-lg">
                {settlement.name}{" "}
                <span className="text-sm font-normal text-muted-foreground capitalize">
                  ({settlement.size})
                </span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <GenerateMapButton
                  settlement={settlement as GeneratedSettlement}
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
              </div>
            </div>
            <LibrarySettlementDetails
              settlement={settlement as GeneratedSettlement}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function LibrarySettlementDetails({
  settlement,
}: {
  settlement: GeneratedSettlement;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generate = useGenerateLibraryNpc();
  const save = useSaveLibraryNpc();
  const [promotingIndex, setPromotingIndex] = useState<number | null>(null);

  const promote = (
    npc: GeneratedSettlement["npcs"][number],
    index: number,
  ) => {
    setPromotingIndex(index);
    const prompt = `${npc.name}, a ${npc.race} ${npc.role}. ${npc.description}`;
    generate.mutate(
      {
        data: {
          prompt,
          locationType: `${settlement.name} (${settlement.size})`,
        },
      },
      {
        onSuccess: (generated) => {
          save.mutate(
            {
              data: {
                ...(generated as GeneratedNpc),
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
                setPromotingIndex(null);
              },
              onError: (err) => {
                toast({
                  title: "Could not save NPC",
                  description: aiErrorMessage(err),
                  variant: "destructive",
                });
                setPromotingIndex(null);
              },
            },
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
        <div className="space-y-1">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Key NPCs
          </h4>
          <ul className="space-y-2">
            {settlement.npcs.map((npc, i) => (
              <li
                key={`${npc.name}-${i}`}
                className="text-sm flex items-start justify-between gap-2"
              >
                <span>
                  <span className="font-semibold">{npc.name}</span>{" "}
                  <span className="text-muted-foreground">
                    ({npc.race} {npc.role})
                  </span>{" "}
                  — {npc.description}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1 shrink-0 h-7 px-2"
                  disabled={promotingIndex !== null}
                  onClick={() => promote(npc, i)}
                >
                  {promotingIndex === i ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="w-3.5 h-3.5" />
                  )}
                  Promote
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {settlement.locations.length > 0 && (
        <div className="space-y-1">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Notable Locations
          </h4>
          <ul className="space-y-1">
            {settlement.locations.map((loc, i) => (
              <li key={`${loc.name}-${i}`} className="text-sm">
                <span className="font-semibold">{loc.name}</span>{" "}
                <span className="text-muted-foreground">({loc.type})</span> —{" "}
                {loc.description}
              </li>
            ))}
          </ul>
        </div>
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

function GenerateMapButton({
  settlement,
}: {
  settlement: GeneratedSettlement;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generate = useGenerateLibraryMap();

  const handleGenerate = () => {
    const locationList = settlement.locations
      .map((l) => `${l.name} (${l.type})`)
      .join(", ");
    const description =
      `A top-down battle map of ${settlement.name}, a ${settlement.size}. ` +
      `${settlement.statistics.notableFeature}. ` +
      `Feature these notable locations across the map: ` +
      `${locationList || "assorted buildings, streets, and gathering places"}.`;

    generate.mutate(
      {
        data: {
          description,
          level: 3,
          size: SETTLEMENT_TO_MAP_SIZE[settlement.size] ?? "medium",
        },
      },
      {
        onSuccess: (map) => {
          toast({
            title: "Battle map generated",
            description: `"${map.name}" saved to your map library.`,
          });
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

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={handleGenerate}
      disabled={generate.isPending}
      className="gap-1"
    >
      {generate.isPending ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <MapIcon className="w-3.5 h-3.5" />
      )}
      {generate.isPending ? "Painting…" : "Generate map"}
    </Button>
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
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Map Library
        </h3>
        {maps?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No saved maps yet.
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {maps?.map((map) => (
            <div
              key={map.id}
              className="bg-card border border-border rounded-xl overflow-hidden shadow-sm"
            >
              {map.backgroundUrl ? (
                <img
                  src={map.backgroundUrl}
                  alt={map.name}
                  className="w-full aspect-video object-cover bg-muted"
                />
              ) : (
                <div className="w-full aspect-video bg-muted flex items-center justify-center">
                  <MapIcon className="w-8 h-8 text-muted-foreground" />
                </div>
              )}
              <div className="p-3 flex items-center justify-between gap-2">
                <span className="font-serif font-semibold truncate">
                  {map.name}
                </span>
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
          ))}
        </div>
      </div>
    </div>
  );
}
