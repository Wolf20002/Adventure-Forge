import { useState } from "react";
import {
  useGenerateRecap,
  useListRecaps,
  useUpdateRecap,
  useDeleteRecap,
  useListNpcs,
  useGenerateNpc,
  useSaveNpc,
  useDeleteNpc,
  useGenerateEncounter,
  useListHooks,
  useGenerateHooks,
  useSaveHook,
  useDeleteHook,
  useListSettlements,
  useGenerateSettlement,
  useSaveSettlement,
  useDeleteSettlement,
  useGenerateSettlementNpcDetails,
  useGenerateSettlementLocationDetails,
  useGenerateLocationDetail,
  useAddInitiativeEntry,
  useGenerateMap,
  useListLibrarySettlements,
  useLoadLibraryMapToSession,
  useRevealSettlementImage,
  getListRecapsQueryKey,
  getListNpcsQueryKey,
  getListHooksQueryKey,
  getListSettlementsQueryKey,
  getListInitiativeQueryKey,
  getListMapsQueryKey,
  type Settlement,
} from "@workspace/api-client-react";
import { AssetImage } from "@/components/asset-image";
import { ArtThumb } from "@/components/art-thumb";
import { PortraitLightbox } from "@/components/portrait-lightbox";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ScrollText,
  UserPlus,
  Swords,
  Lightbulb,
  Trash,
  Save,
  Sparkles,
  Loader2,
  Map as MapIcon,
  Castle,
  ChevronDown,
  ChevronRight,
  Heart,
  Plus,
  Minus,
  Coins,
  Gem,
  Shield,
  RotateCcw,
  Eye,
  AlertTriangle,
  Dices,
  Puzzle as PuzzleIcon,
  Wand2,
  BookOpen,
} from "lucide-react";
import type {
  MonsterStatBlock,
  EncounterLoot,
  EncounterMonster,
  GeneratedLocationDetail,
} from "@workspace/api-client-react";
import { aiErrorMessage } from "./generator-presets";
import {
  MagicItemGenerator,
  TreasureGenerator,
  TrapGenerator,
  TableGenerator,
  QuestGenerator,
  PuzzleGenerator,
} from "./library-generators";

type Section =
  | "scribe"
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

export const ABILITY_KEYS = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
] as const;

type ToolGroup = {
  label: string;
  tools: { key: Section; label: string; icon: typeof ScrollText }[];
};

const TOOL_GROUPS: ToolGroup[] = [
  {
    label: "Session",
    tools: [{ key: "scribe", label: "Scribe", icon: ScrollText }],
  },
  {
    label: "World",
    tools: [
      { key: "npc", label: "NPCs", icon: UserPlus },
      { key: "settlement", label: "Settlement", icon: Castle },
      { key: "map", label: "Map", icon: MapIcon },
    ],
  },
  {
    label: "Encounters",
    tools: [
      { key: "encounter", label: "Encounter", icon: Swords },
      { key: "traps", label: "Traps & Hazards", icon: AlertTriangle },
      { key: "puzzles", label: "Puzzles", icon: PuzzleIcon },
    ],
  },
  {
    label: "Story",
    tools: [
      { key: "hooks", label: "Hooks", icon: Lightbulb },
      { key: "quests", label: "Quests", icon: BookOpen },
      { key: "tables", label: "Random Tables", icon: Dices },
    ],
  },
  {
    label: "Loot",
    tools: [
      { key: "treasure", label: "Treasure", icon: Coins },
      { key: "items", label: "Magic Items", icon: Wand2 },
    ],
  },
];

export function AiToolsPanel({ sessionId }: { sessionId: string }) {
  const [section, setSection] = useState<Section>("scribe");

  return (
    <div className="flex-1 flex min-h-0">
      <ScrollArea className="w-48 shrink-0 border-r border-border bg-muted/20">
        <nav className="p-2 space-y-3">
          {TOOL_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.tools.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setSection(t.key)}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 text-sm font-medium rounded-md transition-colors text-left ${
                      section === t.key
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    <t.icon className="w-4 h-4 shrink-0" /> {t.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </ScrollArea>
      <ScrollArea className="flex-1">
        <div className="p-6 max-w-3xl mx-auto">
          {section === "scribe" && <SessionScribe sessionId={sessionId} />}
          {section === "npc" && <NpcGenerator sessionId={sessionId} />}
          {section === "encounter" && (
            <EncounterGenerator sessionId={sessionId} />
          )}
          {section === "hooks" && <HookBoard sessionId={sessionId} />}
          {section === "settlement" && (
            <SettlementGenerator sessionId={sessionId} />
          )}
          {section === "map" && <MapGenerator sessionId={sessionId} />}
          {section === "treasure" && <TreasureGenerator />}
          {section === "traps" && <TrapGenerator />}
          {section === "tables" && <TableGenerator />}
          {section === "quests" && <QuestGenerator />}
          {section === "puzzles" && <PuzzleGenerator />}
          {section === "items" && <MagicItemGenerator />}
        </div>
      </ScrollArea>
    </div>
  );
}

// --- Session Scribe -------------------------------------------------------

function SessionScribe({ sessionId }: { sessionId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: recaps } = useListRecaps(sessionId, {
    query: { queryKey: getListRecapsQueryKey(sessionId) },
  });
  const generate = useGenerateRecap();
  const update = useUpdateRecap();
  const remove = useDeleteRecap();

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getListRecapsQueryKey(sessionId),
    });

  const handleGenerate = () => {
    generate.mutate(
      { sessionId },
      {
        onSuccess: () => {
          toast({ title: "Recap generated" });
          invalidate();
        },
        onError: (err) =>
          toast({
            title: "Could not generate recap",
            description: aiErrorMessage(err),
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-primary" /> Session Scribe
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Summarize the session chat log into a structured recap.
          </p>
        </div>
        <Button onClick={handleGenerate} disabled={generate.isPending} className="gap-2 shrink-0">
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Recap
        </Button>
      </div>

      {recaps?.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">
          No recaps yet. Generate one from the session chat.
        </p>
      )}

      <div className="space-y-4">
        {recaps?.map((recap) => (
          <RecapCard
            key={recap.id}
            recap={recap}
            onSaveNotes={(notes) =>
              update.mutate(
                { recapId: recap.id, data: { notes } },
                {
                  onSuccess: () => {
                    toast({ title: "Notes saved" });
                    invalidate();
                  },
                },
              )
            }
            onDelete={() =>
              remove.mutate(
                { recapId: recap.id },
                { onSuccess: invalidate },
              )
            }
            saving={update.isPending}
          />
        ))}
      </div>
    </div>
  );
}

type RecapDto = {
  id: string;
  title: string;
  notes: string;
  createdAt: string;
  content: {
    events: string[];
    decisions: string[];
    npcs: string[];
    loot: string[];
    cliffhangers: string[];
  };
};

function RecapCard({
  recap,
  onSaveNotes,
  onDelete,
  saving,
}: {
  recap: RecapDto;
  onSaveNotes: (notes: string) => void;
  onDelete: () => void;
  saving: boolean;
}) {
  const [notes, setNotes] = useState(recap.notes);
  const sections: { label: string; items: string[] }[] = [
    { label: "Events", items: recap.content.events },
    { label: "Decisions", items: recap.content.decisions },
    { label: "NPCs", items: recap.content.npcs },
    { label: "Loot", items: recap.content.loot },
    { label: "Cliffhangers", items: recap.content.cliffhangers },
  ];

  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-serif font-bold text-lg">{recap.title}</h3>
        <Button
          variant="ghost"
          size="icon"
          className="w-8 h-8 text-muted-foreground hover:text-destructive shrink-0"
          onClick={onDelete}
        >
          <Trash className="w-4 h-4" />
        </Button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {sections
          .filter((s) => s.items.length > 0)
          .map((s) => (
            <div key={s.label}>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                {s.label}
              </h4>
              <ul className="list-disc list-inside text-sm space-y-0.5">
                {s.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
      </div>
      <div className="space-y-2 pt-2 border-t border-border">
        <Label className="text-xs">DM Notes</Label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add private notes for this recap..."
          className="min-h-[80px]"
        />
        <Button
          size="sm"
          variant="outline"
          className="gap-1"
          disabled={saving || notes === recap.notes}
          onClick={() => onSaveNotes(notes)}
        >
          <Save className="w-3.5 h-3.5" /> Save Notes
        </Button>
      </div>
    </div>
  );
}

// --- NPC Generator + library ---------------------------------------------

export type GeneratedNpc = {
  name: string;
  race: string;
  role: string;
  challengeRating: string;
  abilityScores: Record<(typeof ABILITY_KEYS)[number], number>;
  inventory: string[];
  personality: string;
  background: string;
  wares: { item: string; price: string }[];
  services: { service: string; cost: string }[];
  disposition?: "ally" | "enemy" | "neutral";
  portraitUrl?: string | null;
};

function NpcGenerator({ sessionId }: { sessionId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: npcs } = useListNpcs(sessionId, {
    query: { queryKey: getListNpcsQueryKey(sessionId) },
  });
  const generate = useGenerateNpc();
  const save = useSaveNpc();
  const remove = useDeleteNpc();

  const [prompt, setPrompt] = useState("");
  const [locationType, setLocationType] = useState("");
  const [tone, setTone] = useState("");
  const [draft, setDraft] = useState<GeneratedNpc | null>(null);
  const [includeHomebrew, setHomebrew] = useHomebrewPref();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListNpcsQueryKey(sessionId) });

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    generate.mutate(
      {
        sessionId,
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
      { sessionId, data: { ...draft, source: "manual" } },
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
          Conjure a fully statted NPC from a short prompt.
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
            <NpcDetails npc={draft} />
            <div className="flex flex-col gap-2 shrink-0">
              <Button size="sm" onClick={handleSaveDraft} disabled={save.isPending} className="gap-1">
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

export function NpcDetails({
  npc,
  source,
}: {
  npc: GeneratedNpc;
  source?: "manual" | "chat" | "homebrew";
}) {
  return (
    <div className="space-y-2 min-w-0">
      <div className="flex items-baseline gap-2 flex-wrap">
        <h3 className="font-serif font-bold text-lg">{npc.name}</h3>
        <span className="text-sm text-muted-foreground">
          {npc.race} {npc.role}
        </span>
        <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">
          CR {npc.challengeRating}
        </span>
        {source === "chat" && (
          <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">
            from chat
          </span>
        )}
      </div>
      <div className="grid grid-cols-6 gap-1 text-center max-w-md">
        {ABILITY_KEYS.map((ab) => (
          <div key={ab} className="bg-muted/50 rounded px-1 py-0.5">
            <div className="text-[10px] text-muted-foreground uppercase">
              {ab.slice(0, 3)}
            </div>
            <div className="text-xs font-mono font-bold">
              {npc.abilityScores[ab]}
            </div>
          </div>
        ))}
      </div>
      {npc.inventory.length > 0 && (
        <p className="text-sm">
          <span className="font-semibold">Inventory: </span>
          {npc.inventory.join(", ")}
        </p>
      )}
      {npc.wares?.length > 0 && (
        <div className="text-sm">
          <span className="font-semibold">For sale:</span>
          <ul className="mt-0.5 space-y-0.5">
            {npc.wares.map((w, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span>{w.item}</span>
                <span className="font-mono text-muted-foreground shrink-0">
                  {w.price}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {npc.services?.length > 0 && (
        <div className="text-sm">
          <span className="font-semibold">Services:</span>
          <ul className="mt-0.5 space-y-0.5">
            {npc.services.map((s, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span>{s.service}</span>
                <span className="font-mono text-muted-foreground shrink-0">
                  {s.cost}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm">
        <span className="font-semibold">Personality: </span>
        {npc.personality}
      </p>
      <p className="text-sm text-muted-foreground">{npc.background}</p>
    </div>
  );
}

export function LocationDetails({
  detail,
}: {
  detail: GeneratedLocationDetail;
}) {
  return (
    <div className="space-y-2 min-w-0">
      <p className="text-sm">
        <span className="font-semibold">Atmosphere: </span>
        {detail.atmosphere}
      </p>
      <p className="text-sm">
        <span className="font-semibold">Who's here: </span>
        {detail.whoIsHere}
      </p>
      {detail.pointsOfInterest.length > 0 && (
        <div className="text-sm">
          <span className="font-semibold">Points of interest:</span>
          <ul className="list-disc list-inside mt-0.5 space-y-0.5">
            {detail.pointsOfInterest.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      {detail.secrets.length > 0 && (
        <div className="text-sm">
          <span className="font-semibold">Secrets &amp; hooks:</span>
          <ul className="list-disc list-inside mt-0.5 space-y-0.5 text-muted-foreground">
            {detail.secrets.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SettlementNpcList({
  npcs,
  generateDetails,
  saveNpc,
  promote,
  promotingIndex,
  onGeneratePortrait,
  portraitPendingIndex,
}: {
  npcs: GeneratedSettlement["npcs"];
  generateDetails: (
    npc: GeneratedSettlement["npcs"][number],
    index: number,
  ) => Promise<GeneratedNpc>;
  saveNpc: (
    npc: GeneratedSettlement["npcs"][number],
    generated: GeneratedNpc,
    onDone: () => void,
  ) => void;
  promote: (npc: GeneratedSettlement["npcs"][number], index: number) => void;
  promotingIndex: number | null;
  onGeneratePortrait?: (index: number) => void;
  portraitPendingIndex?: number | null;
}) {
  const { toast } = useToast();
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [cache, setCache] = useState<Record<number, GeneratedNpc>>({});
  const [loadingIndex, setLoadingIndex] = useState<number | null>(null);
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null,
  );

  const toggle = async (
    npc: GeneratedSettlement["npcs"][number],
    i: number,
  ) => {
    if (expanded[i]) {
      setExpanded((p) => ({ ...p, [i]: false }));
      return;
    }
    setExpanded((p) => ({ ...p, [i]: true }));
    // Saved details (persisted on the record) or an in-session cache hit mean we
    // already have the full stat block — never trigger another generation.
    if (npc.details || cache[i]) return;
    setLoadingIndex(i);
    try {
      const generated = await generateDetails(npc, i);
      setCache((p) => ({ ...p, [i]: generated }));
    } catch (err) {
      toast({
        title: "Could not load NPC details",
        description: aiErrorMessage(err),
        variant: "destructive",
      });
      setExpanded((p) => ({ ...p, [i]: false }));
    } finally {
      setLoadingIndex(null);
    }
  };

  return (
    <div className="space-y-1">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Key NPCs
      </h4>
      <ul className="space-y-2">
        {npcs.map((npc, i) => {
          const isOpen = !!expanded[i];
          // Prefer details persisted on the record (no AI call), then any
          // in-session cache from a first expand.
          const persisted: GeneratedNpc | undefined = npc.details
            ? {
                name: npc.name,
                race: npc.race,
                role: npc.role,
                challengeRating: npc.details.challengeRating,
                abilityScores: npc.details.abilityScores,
                inventory: npc.details.inventory,
                personality: npc.details.personality,
                background: npc.details.background,
                wares: npc.details.wares,
                services: npc.details.services,
                portraitUrl: npc.portraitUrl,
              }
            : undefined;
          const details = persisted ?? cache[i];
          return (
            <li key={`${npc.name}-${i}`} className="text-sm">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  className="flex items-start gap-1.5 text-left min-w-0 flex-1 hover:text-foreground"
                  onClick={() => toggle(npc, i)}
                  aria-expanded={isOpen}
                >
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
                  )}
                  <span>
                    <span className="font-semibold">{npc.name}</span>{" "}
                    <span className="text-muted-foreground">
                      ({npc.race} {npc.role})
                    </span>{" "}
                    — {npc.description}
                  </span>
                </button>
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
              </div>
              {isOpen && (
                <div className="mt-2 ml-5 rounded-md border bg-muted/30 p-3">
                  {loadingIndex === i && !details ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating full details…
                    </div>
                  ) : details ? (
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        {onGeneratePortrait && (
                          <ArtThumb
                            url={npc.portraitUrl}
                            pending={portraitPendingIndex === i}
                            onGenerate={() => onGeneratePortrait(i)}
                            onView={
                              npc.portraitUrl
                                ? () =>
                                    setLightbox({
                                      src: npc.portraitUrl as string,
                                      alt: `${npc.name} portrait`,
                                    })
                                : undefined
                            }
                            label="portrait"
                          />
                        )}
                        <NpcDetails npc={details} />
                      </div>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          Viewing does not save this NPC.
                        </span>
                        <Button
                          size="sm"
                          className="gap-1"
                          disabled={savingIndex !== null}
                          onClick={() => {
                            setSavingIndex(i);
                            saveNpc(npc, details, () => setSavingIndex(null));
                          }}
                        >
                          {savingIndex === i ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UserPlus className="w-3.5 h-3.5" />
                          )}
                          Save to library
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </li>
          );
        })}
      </ul>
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

export function SettlementLocationList({
  locations,
  generateDetails,
}: {
  locations: GeneratedSettlement["locations"];
  generateDetails: (
    loc: GeneratedSettlement["locations"][number],
    index: number,
  ) => Promise<GeneratedLocationDetail>;
}) {
  const { toast } = useToast();
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [cache, setCache] = useState<Record<number, GeneratedLocationDetail>>(
    {},
  );
  const [loadingIndex, setLoadingIndex] = useState<number | null>(null);

  const toggle = async (
    loc: GeneratedSettlement["locations"][number],
    i: number,
  ) => {
    if (expanded[i]) {
      setExpanded((p) => ({ ...p, [i]: false }));
      return;
    }
    setExpanded((p) => ({ ...p, [i]: true }));
    // Saved details (persisted on the record) or an in-session cache hit mean we
    // already have the full write-up — never trigger another generation.
    if (loc.details || cache[i]) return;
    setLoadingIndex(i);
    try {
      const detail = await generateDetails(loc, i);
      setCache((p) => ({ ...p, [i]: detail }));
    } catch (err) {
      toast({
        title: "Could not load location details",
        description: aiErrorMessage(err),
        variant: "destructive",
      });
      setExpanded((p) => ({ ...p, [i]: false }));
    } finally {
      setLoadingIndex(null);
    }
  };

  return (
    <div className="space-y-1">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Notable Locations
      </h4>
      <ul className="space-y-1">
        {locations.map((loc, i) => {
          const isOpen = !!expanded[i];
          // Prefer details persisted on the record (no AI call), then any
          // in-session cache from a first expand.
          const detail = loc.details ?? cache[i];
          return (
            <li key={`${loc.name}-${i}`} className="text-sm">
              <button
                type="button"
                className="flex items-start gap-1.5 text-left w-full hover:text-foreground"
                onClick={() => toggle(loc, i)}
                aria-expanded={isOpen}
              >
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
                )}
                <span>
                  <span className="font-semibold">{loc.name}</span>{" "}
                  <span className="text-muted-foreground">({loc.type})</span> —{" "}
                  {loc.description}
                </span>
              </button>
              {isOpen && (
                <div className="mt-2 ml-5 rounded-md border bg-muted/30 p-3">
                  {loadingIndex === i && !detail ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating location details…
                    </div>
                  ) : detail ? (
                    <LocationDetails detail={detail} />
                  ) : null}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// --- Encounter generator --------------------------------------------------

export type GeneratedEncounter = {
  name: string;
  monsters: EncounterMonster[];
  tactics: string;
  flavor: string;
  xpReward: number;
  loot: EncounterLoot;
};

function rollD20() {
  return Math.floor(Math.random() * 20) + 1;
}

function abilityMod(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

const ABILITY_ORDER: {
  key: keyof MonsterStatBlock["abilityScores"];
  label: string;
}[] = [
  { key: "strength", label: "STR" },
  { key: "dexterity", label: "DEX" },
  { key: "constitution", label: "CON" },
  { key: "intelligence", label: "INT" },
  { key: "wisdom", label: "WIS" },
  { key: "charisma", label: "CHA" },
];

/** Editable per-instance current-HP tracker for one monster copy. */
function HpTracker({ index, max }: { index: number; max: number }) {
  const [current, setCurrent] = useState(max);
  const clamp = (v: number) => Math.max(0, Math.min(max, v));
  return (
    <div className="flex items-center gap-1.5 bg-background border border-border rounded-md px-2 py-1">
      <span className="text-xs text-muted-foreground w-6 shrink-0">
        #{index + 1}
      </span>
      <Heart className="w-3.5 h-3.5 text-red-500 shrink-0" />
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="w-6 h-6"
        onClick={() => setCurrent((c) => clamp(c - 1))}
      >
        <Minus className="w-3 h-3" />
      </Button>
      <Input
        type="number"
        value={current}
        onChange={(e) => setCurrent(clamp(parseInt(e.target.value) || 0))}
        className="h-7 w-14 text-center px-1 font-mono"
      />
      <span className="text-xs text-muted-foreground font-mono shrink-0">
        / {max}
      </span>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="w-6 h-6"
        onClick={() => setCurrent((c) => clamp(c + 1))}
      >
        <Plus className="w-3 h-3" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="w-6 h-6 text-muted-foreground"
        title="Reset to full"
        onClick={() => setCurrent(max)}
      >
        <RotateCcw className="w-3 h-3" />
      </Button>
    </div>
  );
}

/** A collapsible monster card: reference, full stat block, and HP trackers. */
function MonsterStatCard({
  monster,
  onGenerateArt,
  artPending,
}: {
  monster: EncounterMonster;
  onGenerateArt?: () => void;
  artPending?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null,
  );
  const sb = monster.statBlock;
  return (
    <div className="bg-muted/30 border border-border rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/50 transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" />
          )}
          <span className="font-medium truncate">{monster.name}</span>
        </span>
        <span className="font-mono text-xs text-muted-foreground shrink-0">
          CR {monster.challengeRating} ×{monster.count}
        </span>
      </button>
      {onGenerateArt && (
        <div className="flex items-center gap-3 px-3 py-2 border-t border-border">
          <ArtThumb
            url={monster.artUrl}
            pending={!!artPending}
            onGenerate={onGenerateArt}
            label="token"
            onView={
              monster.artUrl
                ? () =>
                    setLightbox({
                      src: monster.artUrl as string,
                      alt: `${monster.name} token art`,
                    })
                : undefined
            }
          />
          <p className="text-xs text-muted-foreground">
            Token art is placed on the map when this monster is dropped onto the
            board.
          </p>
        </div>
      )}
      {open && (
        <div className="px-3 pb-3 pt-1 space-y-3 border-t border-border">
          {!sb ? (
            <p className="text-xs text-muted-foreground italic pt-2">
              No stat block found in the SRD compendium for "{monster.name}".
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground pt-2">
                {sb.size} {sb.type}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span className="flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="font-semibold">AC</span> {sb.armorClass}
                  {sb.armorType ? (
                    <span className="text-muted-foreground">({sb.armorType})</span>
                  ) : null}
                </span>
                <span className="flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 text-red-500" />
                  <span className="font-semibold">HP</span> {sb.hitPoints}
                  {sb.hitDice ? (
                    <span className="text-muted-foreground">({sb.hitDice})</span>
                  ) : null}
                </span>
                <span>
                  <span className="font-semibold">Speed</span> {sb.speed}
                </span>
                <span>
                  <span className="font-semibold">CR</span> {sb.challengeRating}
                  {sb.xp ? (
                    <span className="text-muted-foreground"> ({sb.xp} XP)</span>
                  ) : null}
                </span>
              </div>

              <div className="grid grid-cols-6 gap-1 text-center">
                {ABILITY_ORDER.map(({ key, label }) => (
                  <div key={key} className="bg-background rounded py-1">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {label}
                    </div>
                    <div className="text-sm font-semibold">
                      {sb.abilityScores[key]}
                    </div>
                    <div className="text-xs font-mono text-muted-foreground">
                      {abilityMod(sb.abilityScores[key])}
                    </div>
                  </div>
                ))}
              </div>

              {sb.savingThrows.length > 0 && (
                <p className="text-sm">
                  <span className="font-semibold">Saving Throws: </span>
                  {sb.savingThrows
                    .map(
                      (s) =>
                        `${s.ability} ${s.value >= 0 ? "+" : ""}${s.value}`,
                    )
                    .join(", ")}
                </p>
              )}

              {sb.specialAbilities.length > 0 && (
                <div className="space-y-1">
                  {sb.specialAbilities.map((a, i) => (
                    <p key={`${a.name}-${i}`} className="text-xs">
                      <span className="font-semibold italic">{a.name}. </span>
                      {a.desc}
                    </p>
                  ))}
                </div>
              )}

              {sb.actions.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Actions
                  </p>
                  {sb.actions.map((a, i) => (
                    <p key={`${a.name}-${i}`} className="text-xs">
                      <span className="font-semibold italic">{a.name}. </span>
                      {a.desc}
                    </p>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Health Trackers
                </p>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: monster.count }).map((_, i) => (
                    <HpTracker key={i} index={i} max={sb.hitPoints} />
                  ))}
                </div>
              </div>
            </>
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

/** The "Dropped loot" section of an encounter. */
function EncounterLootSection({ loot }: { loot: EncounterLoot }) {
  const hasLoot =
    !!loot.coins.trim() || loot.items.length > 0 || !!loot.magicItem;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <Coins className="w-3.5 h-3.5 text-amber-500" /> Dropped Loot
      </p>
      {!hasLoot ? (
        <p className="text-sm text-muted-foreground italic">
          No loot dropped.
        </p>
      ) : (
        <div className="space-y-1.5 text-sm">
          {loot.coins.trim() && (
            <p>
              <span className="font-semibold">Coins: </span>
              {loot.coins}
            </p>
          )}
          {loot.items.length > 0 && (
            <ul className="space-y-1">
              {loot.items.map((it, i) => (
                <li
                  key={`${it.name}-${i}`}
                  className="flex items-center justify-between bg-muted/30 rounded px-3 py-1"
                >
                  <span>
                    {it.name}
                    {it.quantity > 1 ? (
                      <span className="text-muted-foreground"> ×{it.quantity}</span>
                    ) : null}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {it.value}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {loot.magicItem && (
            <p className="flex items-center gap-1.5">
              <Gem className="w-3.5 h-3.5 text-purple-500 shrink-0" />
              <span className="font-semibold">Magic item: </span>
              {loot.magicItem}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Shared rich body for a generated or saved encounter. */
export function EncounterDetails({
  encounter,
  onMonsterArt,
  artPendingIndex,
}: {
  encounter: GeneratedEncounter;
  onMonsterArt?: (index: number) => void;
  artPendingIndex?: number | null;
}) {
  return (
    <>
      <p className="text-sm text-muted-foreground italic">{encounter.flavor}</p>
      <div className="space-y-2">
        {encounter.monsters.map((m, i) => (
          <MonsterStatCard
            key={`${m.name}-${i}`}
            monster={m}
            onGenerateArt={onMonsterArt ? () => onMonsterArt(i) : undefined}
            artPending={artPendingIndex === i}
          />
        ))}
      </div>
      <p className="text-sm">
        <span className="font-semibold">Tactics: </span>
        {encounter.tactics}
      </p>
      <EncounterLootSection loot={encounter.loot} />
    </>
  );
}

function EncounterGenerator({ sessionId }: { sessionId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const generate = useGenerateEncounter();
  const addInit = useAddInitiativeEntry();

  const [partyLevel, setPartyLevel] = useState("3");
  const [partySize, setPartySize] = useState("4");
  const [terrain, setTerrain] = useState("forest");
  const [difficulty, setDifficulty] = useState<
    "easy" | "medium" | "hard" | "deadly"
  >("medium");
  const [result, setResult] = useState<GeneratedEncounter | null>(null);

  const handleGenerate = () => {
    generate.mutate(
      {
        sessionId,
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

  const handleAddToInitiative = async () => {
    if (!result) return;
    for (const monster of result.monsters) {
      for (let i = 0; i < monster.count; i++) {
        const name =
          monster.count > 1 ? `${monster.name} ${i + 1}` : monster.name;
        await addInit.mutateAsync({
          sessionId,
          data: { name, initiative: rollD20(), isEnemy: true },
        });
      }
    }
    queryClient.invalidateQueries({
      queryKey: getListInitiativeQueryKey(sessionId),
    });
    toast({ title: "Monsters added to initiative" });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <Swords className="w-5 h-5 text-primary" /> Random Encounter
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Build a balanced combat encounter and drop it into initiative.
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
        <Button onClick={handleGenerate} disabled={generate.isPending} className="gap-2">
          {generate.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Generate Encounter
        </Button>
      </div>

      {result && (
        <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-bold text-lg">{result.name}</h3>
            <span className="text-xs font-mono bg-muted px-2 py-1 rounded shrink-0">
              {result.xpReward} XP
            </span>
          </div>
          <EncounterDetails encounter={result} />
          <Button
            onClick={handleAddToInitiative}
            disabled={addInit.isPending}
            className="gap-2"
          >
            <Swords className="w-4 h-4" /> Add to Initiative
          </Button>
        </div>
      )}
    </div>
  );
}

// --- Adventure hook board -------------------------------------------------

export type GeneratedHook = {
  title: string;
  premise: string;
  keyNpcs: string[];
  consequence: string;
};

function HookBoard({ sessionId }: { sessionId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: hooks } = useListHooks(sessionId, {
    query: { queryKey: getListHooksQueryKey(sessionId) },
  });
  const generate = useGenerateHooks();
  const save = useSaveHook();
  const remove = useDeleteHook();

  const [theme, setTheme] = useState("");
  const [recentEvents, setRecentEvents] = useState("");
  const [drafts, setDrafts] = useState<GeneratedHook[]>([]);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListHooksQueryKey(sessionId) });

  const handleGenerate = () => {
    if (!theme.trim()) return;
    generate.mutate(
      {
        sessionId,
        data: { theme, recentEvents: recentEvents || undefined },
      },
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
      { sessionId, data: hook },
      {
        onSuccess: () => {
          toast({ title: "Hook pinned to board" });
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
          Spin up plot hooks and pin your favorites to the board.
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
                <Button size="sm" onClick={() => handlePin(hook)} disabled={save.isPending} className="gap-1">
                  <Save className="w-3.5 h-3.5" /> Pin
                </Button>
              }
            />
          ))}
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Pinned Hooks
        </h3>
        {hooks?.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No pinned hooks yet.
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

export function HookCard({
  hook,
  action,
}: {
  hook: GeneratedHook;
  action: React.ReactNode;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 shadow-sm space-y-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-serif font-bold">{hook.title}</h3>
        <div className="shrink-0">{action}</div>
      </div>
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
    </div>
  );
}

// --- Settlement generator + library --------------------------------------

export const SETTLEMENT_SIZES = [
  "hamlet",
  "village",
  "town",
  "city",
  "metropolis",
] as const;

export type SettlementSize = (typeof SETTLEMENT_SIZES)[number];

export type SettlementStatistics = {
  population: string;
  government: string;
  economy: string;
  defenses: string;
  demographics: string;
  notableFeature: string;
  dangers: string;
};

export type GeneratedSettlement = {
  name: string;
  size: string;
  statistics: SettlementStatistics;
  npcs: {
    name: string;
    race: string;
    role: string;
    description: string;
    portraitUrl?: string | null;
    details?: {
      challengeRating: string;
      abilityScores: Record<(typeof ABILITY_KEYS)[number], number>;
      inventory: string[];
      personality: string;
      background: string;
      wares: { item: string; price: string }[];
      services: { service: string; cost: string }[];
    } | null;
  }[];
  locations: {
    name: string;
    type: string;
    description: string;
    details?: {
      atmosphere: string;
      whoIsHere: string;
      pointsOfInterest: string[];
      secrets: string[];
    } | null;
  }[];
  hooks: string[];
};

function LibrarySettlementArtSection({ sessionId }: { sessionId: string }) {
  const { toast } = useToast();
  const { data: librarySettlements } = useListLibrarySettlements();
  const loadMap = useLoadLibraryMapToSession();
  const revealImage = useRevealSettlementImage();
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null,
  );

  const withArt = (librarySettlements ?? []).filter(
    (s: Settlement) => s.mapId || s.townImageUrl,
  );

  if (withArt.length === 0) return null;

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Library Art
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Push art from your personal library into this session.
        </p>
      </div>
      {withArt.map((settlement: Settlement) => (
        <div
          key={settlement.id}
          className="bg-card border border-border rounded-xl p-4 space-y-3"
        >
          <p className="font-serif font-semibold text-sm">{settlement.name}</p>
          <div className="flex flex-wrap gap-2">
            {settlement.mapId && (
              <Button
                size="sm"
                variant="secondary"
                disabled={loadMap.isPending}
                onClick={() =>
                  loadMap.mutate(
                    { sessionId, data: { libraryMapId: settlement.mapId! } },
                    {
                      onSuccess: () =>
                        toast({
                          title: `${settlement.name} map loaded to session`,
                        }),
                      onError: () =>
                        toast({
                          title: "Could not load map",
                          variant: "destructive",
                        }),
                    },
                  )
                }
              >
                {loadMap.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin mr-1" />
                ) : (
                  <MapIcon className="w-3 h-3 mr-1" />
                )}
                Load map
              </Button>
            )}
            {settlement.townImageUrl && (
              <Button
                size="sm"
                variant="secondary"
                disabled={revealImage.isPending}
                onClick={() =>
                  revealImage.mutate(
                    {
                      sessionId,
                      data: {
                        imageUrl: settlement.townImageUrl!,
                        name: settlement.name,
                      },
                    },
                    {
                      onSuccess: () =>
                        toast({
                          title: `${settlement.name} town image revealed`,
                        }),
                      onError: () =>
                        toast({
                          title: "Could not reveal image",
                          variant: "destructive",
                        }),
                    },
                  )
                }
              >
                {revealImage.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin mr-1" />
                ) : (
                  <Eye className="w-3 h-3 mr-1" />
                )}
                Reveal town image
              </Button>
            )}
          </div>
          {(settlement.mapPreviewUrl || settlement.townImageUrl) && (
            <div className="flex gap-2 flex-wrap">
              {settlement.mapPreviewUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      src: settlement.mapPreviewUrl as string,
                      alt: `${settlement.name} map preview`,
                    })
                  }
                  className="overflow-hidden rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                  aria-label={`View ${settlement.name} map preview full size`}
                >
                  <AssetImage
                    src={settlement.mapPreviewUrl}
                    alt="Map preview"
                    className="w-24 h-16 object-cover transition-transform hover:scale-105"
                  />
                </button>
              )}
              {settlement.townImageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      src: settlement.townImageUrl as string,
                      alt: `${settlement.name} town illustration`,
                    })
                  }
                  className="overflow-hidden rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                  aria-label={`View ${settlement.name} town illustration full size`}
                >
                  <AssetImage
                    src={settlement.townImageUrl}
                    alt="Town illustration"
                    className="w-24 h-16 object-cover transition-transform hover:scale-105"
                  />
                </button>
              )}
            </div>
          )}
        </div>
      ))}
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

function SettlementGenerator({ sessionId }: { sessionId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: settlements } = useListSettlements(sessionId, {
    query: { queryKey: getListSettlementsQueryKey(sessionId) },
  });
  const generate = useGenerateSettlement();
  const save = useSaveSettlement();
  const remove = useDeleteSettlement();

  const [description, setDescription] = useState("");
  const [size, setSize] = useState<SettlementSize>("village");
  const [draft, setDraft] = useState<GeneratedSettlement | null>(null);
  const [includeHomebrew, setHomebrew] = useHomebrewPref();

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getListSettlementsQueryKey(sessionId),
    });

  const handleGenerate = () => {
    if (!description.trim()) return;
    generate.mutate(
      { sessionId, data: { description, size, includeHomebrew } },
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
      { sessionId, data: { ...draft, size } },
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
          <Select
            value={size}
            onValueChange={(v) => setSize(v as SettlementSize)}
          >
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
              <GenerateMapButton sessionId={sessionId} settlement={draft} />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setDraft(null)}
              >
                Discard
              </Button>
            </div>
          </div>
          <SettlementDetails settlement={draft} sessionId={sessionId} />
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
                  sessionId={sessionId}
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
            <SettlementDetails
              settlement={settlement as GeneratedSettlement}
              sessionId={sessionId}
            />
          </div>
        ))}
      </div>
      <LibrarySettlementArtSection sessionId={sessionId} />
    </div>
  );
}

function SettlementDetails({
  settlement,
  sessionId,
}: {
  settlement: GeneratedSettlement;
  sessionId: string;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generate = useGenerateNpc();
  const generateForView = useGenerateNpc();
  const generateLocation = useGenerateLocationDetail();
  const save = useSaveNpc();
  const npcDetails = useGenerateSettlementNpcDetails();
  const locationDetails = useGenerateSettlementLocationDetails();
  const [promotingIndex, setPromotingIndex] = useState<number | null>(null);

  const settlementContext = `${settlement.name} (${settlement.size})`;
  const npcPrompt = (npc: GeneratedSettlement["npcs"][number]) =>
    `${npc.name}, a ${npc.race} ${npc.role}. ${npc.description}`;

  const generateNpcDetails = async (
    npc: GeneratedSettlement["npcs"][number],
    index: number,
  ): Promise<GeneratedNpc> => {
    // Saved session settlements have an id: persist details on the record so
    // re-expanding never regenerates. Unsaved drafts fall back to in-memory.
    const settlementId = (settlement as Partial<Settlement>).id;
    if (settlementId) {
      const updated = await npcDetails.mutateAsync({
        settlementId,
        npcIndex: index,
      });
      queryClient.invalidateQueries({
        queryKey: getListSettlementsQueryKey(sessionId),
      });
      const saved = updated.npcs[index]?.details;
      if (saved) {
        return { name: npc.name, race: npc.race, role: npc.role, ...saved };
      }
    }
    const generated = await generateForView.mutateAsync({
      sessionId,
      data: { prompt: npcPrompt(npc), locationType: settlementContext },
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
    // Saved session/library settlements have an id: persist details on the
    // record so re-expanding never regenerates. Unsaved drafts fall back to
    // in-memory generation.
    const settlementId = (settlement as Partial<Settlement>).id;
    if (settlementId) {
      const updated = await locationDetails.mutateAsync({
        settlementId,
        locationIndex: index,
      });
      queryClient.invalidateQueries({
        queryKey: getListSettlementsQueryKey(sessionId),
      });
      const saved = updated.locations[index]?.details;
      if (saved) return saved;
    }
    return generateLocation.mutateAsync({
      sessionId,
      data: {
        name: loc.name,
        type: loc.type,
        description: loc.description,
        context: settlementContext,
      },
    });
  };

  const saveNpc = (
    npc: GeneratedSettlement["npcs"][number],
    generated: GeneratedNpc,
    onDone: () => void,
  ) => {
    save.mutate(
      {
        sessionId,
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
            queryKey: getListNpcsQueryKey(sessionId),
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
    const prompt = `${npc.name}, a ${npc.race} ${npc.role}. ${npc.description}`;
    generate.mutate(
      {
        sessionId,
        data: { prompt, locationType: `${settlement.name} (${settlement.size})` },
      },
      {
        onSuccess: (generated) => {
          save.mutate(
            {
              sessionId,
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
                  queryKey: getListNpcsQueryKey(sessionId),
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
        <SettlementNpcList
          npcs={settlement.npcs}
          generateDetails={generateNpcDetails}
          saveNpc={saveNpc}
          promote={promote}
          promotingIndex={promotingIndex}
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

export const SETTLEMENT_TO_MAP_SIZE: Record<string, "small" | "medium" | "large"> = {
  hamlet: "small",
  village: "small",
  town: "medium",
  city: "large",
  metropolis: "large",
};

function GenerateMapButton({
  sessionId,
  settlement,
}: {
  sessionId: string;
  settlement: GeneratedSettlement;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generate = useGenerateMap();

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
        sessionId,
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
            description: `"${map.name}" is now the active map.`,
          });
          queryClient.invalidateQueries({
            queryKey: getListMapsQueryKey(sessionId),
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

// --- AI Map generator -----------------------------------------------------

function MapGenerator({ sessionId }: { sessionId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const generate = useGenerateMap();

  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("3");
  const [size, setSize] = useState<"small" | "medium" | "large">("medium");
  const [environment, setEnvironment] = useState("");

  const handleGenerate = () => {
    if (!description.trim()) return;
    generate.mutate(
      {
        sessionId,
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
            description: `"${map.name}" is now the active map.`,
          });
          queryClient.invalidateQueries({
            queryKey: getListMapsQueryKey(sessionId),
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
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold flex items-center gap-2">
          <MapIcon className="w-5 h-5 text-primary" /> Map Generator
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Describe a location and the AI paints a full battle map with a labeled
          layout, hidden monsters, and loot — auto-placed and made active.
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
              onValueChange={(v) =>
                setSize(v as "small" | "medium" | "large")
              }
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
    </div>
  );
}
