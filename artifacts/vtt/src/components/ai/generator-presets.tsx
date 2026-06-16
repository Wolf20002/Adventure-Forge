import { Dices } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// --- Random helpers -------------------------------------------------------

export function randomItem<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// --- Shared quick-pick + Random control -----------------------------------

export type Preset<T> = { label: string; values: T };

export function PresetBar<T>({
  presets,
  onPreset,
  onRandom,
  label = "Quick start",
}: {
  presets: readonly Preset<T>[];
  onPreset: (values: T) => void;
  onRandom: () => void;
  label?: string;
}) {
  return (
    <div className="flex items-end gap-2">
      <div className="flex-1 space-y-2">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <Select
          value=""
          onValueChange={(chosen) => {
            const preset = presets.find((p) => p.label === chosen);
            if (preset) onPreset(preset.values);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Pick a preset…" />
          </SelectTrigger>
          <SelectContent>
            {presets.map((p) => (
              <SelectItem key={p.label} value={p.label}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button
        type="button"
        variant="outline"
        className="gap-1.5 shrink-0"
        onClick={onRandom}
      >
        <Dices className="w-4 h-4" /> Random
      </Button>
    </div>
  );
}

// --- Preset data ----------------------------------------------------------

export type NpcPreset = { prompt: string; locationType?: string; tone?: string };

export const NPC_PRESETS: Preset<NpcPreset>[] = [
  {
    label: "Tavern keeper",
    values: {
      prompt: "A warm, gossipy tavern keeper who knows everyone's business",
      locationType: "Tavern",
      tone: "Friendly",
    },
  },
  {
    label: "Blacksmith",
    values: {
      prompt:
        "A grizzled blacksmith with a mysterious past and a secret commission",
      locationType: "Forge",
      tone: "Gruff",
    },
  },
  {
    label: "Town guard",
    values: {
      prompt:
        "A weary town guard captain stretched thin by recent troubles",
      locationType: "Gatehouse",
      tone: "Stern",
    },
  },
  {
    label: "Traveling merchant",
    values: {
      prompt:
        "A silver-tongued traveling merchant peddling exotic and questionable wares",
      locationType: "Market",
      tone: "Charming",
    },
  },
  {
    label: "Hedge wizard",
    values: {
      prompt:
        "An eccentric hedge wizard brewing potions in a cluttered cottage",
      locationType: "Cottage",
      tone: "Whimsical",
    },
  },
  {
    label: "Innkeeper",
    values: {
      prompt: "A motherly innkeeper who treats every guest like family",
      locationType: "Inn",
      tone: "Warm",
    },
  },
  {
    label: "Thieves' guild fence",
    values: {
      prompt:
        "A cautious thieves' guild fence who deals in stolen goods and secrets",
      locationType: "Back alley",
      tone: "Sinister",
    },
  },
  {
    label: "Temple acolyte",
    values: {
      prompt: "A devout temple acolyte wrestling with a crisis of faith",
      locationType: "Temple",
      tone: "Earnest",
    },
  },
  {
    label: "Noble heir",
    values: {
      prompt: "A spoiled noble heir desperate to prove themselves",
      locationType: "Manor",
      tone: "Haughty",
    },
  },
];

export type EncounterDifficulty = "easy" | "medium" | "hard" | "deadly";
export const ENCOUNTER_DIFFICULTIES: readonly EncounterDifficulty[] = [
  "easy",
  "medium",
  "hard",
  "deadly",
];
export const ENCOUNTER_TERRAINS = [
  "forest",
  "dungeon",
  "swamp",
  "mountain pass",
  "coastal cliffs",
  "desert ruins",
  "frozen tundra",
  "underdark cavern",
  "city streets",
  "haunted graveyard",
] as const;

export type EncounterPreset = {
  terrain: string;
  difficulty: EncounterDifficulty;
};

export const ENCOUNTER_PRESETS: Preset<EncounterPreset>[] = [
  { label: "Forest ambush", values: { terrain: "forest", difficulty: "medium" } },
  { label: "Dungeon delve", values: { terrain: "dungeon", difficulty: "hard" } },
  { label: "Swamp horror", values: { terrain: "swamp", difficulty: "deadly" } },
  {
    label: "Mountain pass",
    values: { terrain: "mountain pass", difficulty: "medium" },
  },
  {
    label: "Coastal raid",
    values: { terrain: "coastal cliffs", difficulty: "hard" },
  },
  {
    label: "Desert ruins",
    values: { terrain: "desert ruins", difficulty: "medium" },
  },
  {
    label: "Frozen tundra",
    values: { terrain: "frozen tundra", difficulty: "hard" },
  },
  {
    label: "City alley brawl",
    values: { terrain: "city streets", difficulty: "easy" },
  },
];

export type HookPreset = { theme: string };

export const HOOK_PRESETS: Preset<HookPreset>[] = [
  {
    label: "Political intrigue",
    values: { theme: "Political intrigue and betrayal among rival noble houses" },
  },
  {
    label: "Ancient evil stirs",
    values: { theme: "An ancient evil long sealed away begins to stir" },
  },
  {
    label: "Missing persons",
    values: {
      theme: "A string of mysterious disappearances in a frightened town",
    },
  },
  {
    label: "Cult uprising",
    values: { theme: "A secret cult working to summon their dark patron" },
  },
  {
    label: "Daring heist",
    values: { theme: "A daring heist against a heavily guarded vault" },
  },
  {
    label: "Cursed bloodline",
    values: {
      theme: "A cursed bloodline haunted by the sins of its ancestors",
    },
  },
  {
    label: "War on the horizon",
    values: { theme: "Two nations sliding toward an inevitable war" },
  },
  {
    label: "Planar rift",
    values: {
      theme: "A tear in reality leaking creatures from another plane",
    },
  },
];

export type SettlementSizeValue =
  | "hamlet"
  | "village"
  | "town"
  | "city"
  | "metropolis";
export const SETTLEMENT_SIZE_VALUES: readonly SettlementSizeValue[] = [
  "hamlet",
  "village",
  "town",
  "city",
  "metropolis",
];

export type SettlementPreset = {
  description: string;
  size: SettlementSizeValue;
};

export const SETTLEMENT_PRESETS: Preset<SettlementPreset>[] = [
  {
    label: "Fishing village",
    values: {
      description: "A frosty fishing village clinging to a northern fjord",
      size: "village",
    },
  },
  {
    label: "Trade town",
    values: {
      description: "A bustling crossroads trade town where every road meets",
      size: "town",
    },
  },
  {
    label: "Mining outpost",
    values: {
      description: "A rough mining outpost carved into a mountainside",
      size: "hamlet",
    },
  },
  {
    label: "Capital city",
    values: {
      description:
        "A sprawling capital city of marble spires and crowded markets",
      size: "city",
    },
  },
  {
    label: "Forest hamlet",
    values: {
      description: "A secluded hamlet hidden deep within an ancient forest",
      size: "hamlet",
    },
  },
  {
    label: "Desert oasis",
    values: {
      description:
        "A sun-baked oasis town surviving on a single sacred spring",
      size: "town",
    },
  },
  {
    label: "Port metropolis",
    values: {
      description: "A teeming port metropolis ruled by merchant princes",
      size: "metropolis",
    },
  },
  {
    label: "Border fortress",
    values: {
      description: "A grim border fortress town bracing for invasion",
      size: "town",
    },
  },
];

export type MapSizeValue = "small" | "medium" | "large";
export const MAP_SIZE_VALUES: readonly MapSizeValue[] = [
  "small",
  "medium",
  "large",
];

export type MapPreset = {
  description: string;
  size: MapSizeValue;
  environment?: string;
};

export const MAP_PRESETS: Preset<MapPreset>[] = [
  {
    label: "Goblin warren",
    values: {
      description: "A ruined goblin warren in a flooded cave system",
      size: "medium",
      environment: "cavern",
    },
  },
  {
    label: "Ancient crypt",
    values: {
      description:
        "A torch-lit crypt of forgotten kings, sealed for centuries",
      size: "medium",
      environment: "crypt",
    },
  },
  {
    label: "Forest clearing",
    values: {
      description:
        "A moonlit forest clearing around a ring of standing stones",
      size: "small",
      environment: "forest",
    },
  },
  {
    label: "Bandit camp",
    values: {
      description: "A fortified bandit camp behind a wooden palisade",
      size: "medium",
      environment: "wilderness",
    },
  },
  {
    label: "Wizard's tower",
    values: {
      description: "The cluttered upper chamber of a mad wizard's tower",
      size: "small",
      environment: "interior",
    },
  },
  {
    label: "Frozen cavern",
    values: {
      description: "A glittering ice cavern with treacherous frozen pools",
      size: "medium",
      environment: "cavern",
    },
  },
  {
    label: "Dragon's lair",
    values: {
      description: "A vast volcanic cavern serving as a dragon's lair",
      size: "large",
      environment: "cavern",
    },
  },
  {
    label: "Castle courtyard",
    values: {
      description: "A grand castle courtyard ringed by battlements",
      size: "large",
      environment: "exterior",
    },
  },
];

export type TreasureTierValue = "0-4" | "5-10" | "11-16" | "17+";
export const TREASURE_TIER_VALUES: readonly TreasureTierValue[] = [
  "0-4",
  "5-10",
  "11-16",
  "17+",
];

export type TreasurePreset = { tier: TreasureTierValue; theme: string };

export const TREASURE_PRESETS: Preset<TreasurePreset>[] = [
  {
    label: "Pirate's cache",
    values: { tier: "5-10", theme: "A drowned pirate's barnacle-crusted cache" },
  },
  {
    label: "Dragon's hoard",
    values: { tier: "17+", theme: "A legendary dragon's mountainous hoard" },
  },
  {
    label: "Goblin loot",
    values: { tier: "0-4", theme: "A grubby pile of goblin plunder" },
  },
  {
    label: "Noble's vault",
    values: {
      tier: "11-16",
      theme: "A noble family's hidden vault of heirlooms",
    },
  },
  {
    label: "Tomb treasure",
    values: { tier: "11-16", theme: "Funerary treasures from an ancient tomb" },
  },
  {
    label: "Wizard's reagents",
    values: {
      tier: "5-10",
      theme: "A wizard's trove of rare reagents and curios",
    },
  },
  {
    label: "Cult offerings",
    values: {
      tier: "5-10",
      theme: "Dark offerings hoarded by a forgotten cult",
    },
  },
  {
    label: "Bandit stash",
    values: { tier: "0-4", theme: "A bandit gang's stolen stash" },
  },
];

export type TrapSeverityValue = "setback" | "dangerous" | "deadly";
export const TRAP_SEVERITY_VALUES: readonly TrapSeverityValue[] = [
  "setback",
  "dangerous",
  "deadly",
];

export type TrapPreset = { prompt: string; severity: TrapSeverityValue };

export const TRAP_PRESETS: Preset<TrapPreset>[] = [
  {
    label: "Spiked pit",
    values: {
      prompt: "A concealed spiked pit beneath loose floorboards",
      severity: "dangerous",
    },
  },
  {
    label: "Poison darts",
    values: {
      prompt: "Pressure-plate poison darts lining a narrow hall",
      severity: "dangerous",
    },
  },
  {
    label: "Collapsing bridge",
    values: {
      prompt: "A rope bridge rigged to collapse over a chasm",
      severity: "deadly",
    },
  },
  {
    label: "Flame jets",
    values: {
      prompt: "Hidden nozzles that gout flame across a corridor",
      severity: "deadly",
    },
  },
  {
    label: "Swinging blade",
    values: {
      prompt: "A pendulum blade triggered by a tripwire",
      severity: "dangerous",
    },
  },
  {
    label: "Sleeping gas",
    values: {
      prompt: "A sealed room that floods with sleeping gas",
      severity: "setback",
    },
  },
  {
    label: "Crushing walls",
    values: {
      prompt: "Walls that slowly grind inward to crush intruders",
      severity: "deadly",
    },
  },
  {
    label: "Alarm rune",
    values: {
      prompt: "A glowing rune that shrieks and summons guards",
      severity: "setback",
    },
  },
];

export type TableTypeValue = "random-encounter" | "travel-event" | "weather";
export const TABLE_TYPE_VALUES: readonly TableTypeValue[] = [
  "random-encounter",
  "travel-event",
  "weather",
];
export const TABLE_DIE_VALUES = [8, 12, 20] as const;

export type TablePreset = { region: string; tableType: TableTypeValue };

export const TABLE_PRESETS: Preset<TablePreset>[] = [
  {
    label: "Mountain passes",
    values: {
      region: "The Stonefang mountain passes",
      tableType: "random-encounter",
    },
  },
  {
    label: "Forest road",
    values: {
      region: "The old forest road through the Whisperwood",
      tableType: "travel-event",
    },
  },
  {
    label: "Coastal storms",
    values: { region: "The storm-lashed Saltmist coast", tableType: "weather" },
  },
  {
    label: "Desert crossing",
    values: { region: "The scorching Ashen Waste", tableType: "travel-event" },
  },
  {
    label: "Haunted marsh",
    values: {
      region: "The fog-choked Mournmire marsh",
      tableType: "random-encounter",
    },
  },
  {
    label: "City underbelly",
    values: {
      region: "The crime-ridden docks district",
      tableType: "random-encounter",
    },
  },
  {
    label: "Frozen north",
    values: {
      region: "The frozen reaches beyond the Frostwall",
      tableType: "weather",
    },
  },
  {
    label: "Underdark tunnels",
    values: {
      region: "The lightless Underdark tunnels",
      tableType: "random-encounter",
    },
  },
];

export type QuestPreset = { premise: string; tone?: string };

export const QUEST_PRESETS: Preset<QuestPreset>[] = [
  {
    label: "Cult summoning",
    values: {
      premise: "A cult is summoning a star-spawn beneath the city",
      tone: "Grimdark",
    },
  },
  {
    label: "Stolen heirloom",
    values: {
      premise: "A noble's priceless heirloom has been stolen by a rival",
      tone: "Intrigue",
    },
  },
  {
    label: "Rescue mission",
    values: {
      premise: "Villagers have been dragged off to a monster's lair",
      tone: "Heroic",
    },
  },
  {
    label: "Dragon threat",
    values: {
      premise: "A young dragon has begun terrorizing the countryside",
      tone: "Epic",
    },
  },
  {
    label: "Haunted manor",
    values: {
      premise: "A grand manor is plagued by a vengeful spirit",
      tone: "Gothic horror",
    },
  },
  {
    label: "Lost expedition",
    values: {
      premise: "An expedition into ancient ruins has gone silent",
      tone: "Mystery",
    },
  },
  {
    label: "Rebellion brewing",
    values: {
      premise: "An oppressed town is on the brink of open rebellion",
      tone: "Gritty",
    },
  },
  {
    label: "Planar incursion",
    values: {
      premise: "Fiends are slipping through a weakening planar seal",
      tone: "Apocalyptic",
    },
  },
];
