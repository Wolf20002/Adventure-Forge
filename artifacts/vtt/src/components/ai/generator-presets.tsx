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

// --- Shared AI error helper ----------------------------------------------

export function aiErrorMessage(err: unknown): string {
  const anyErr = err as { data?: { error?: string }; message?: string };
  return (
    anyErr?.data?.error ??
    anyErr?.message ??
    "The AI service is unavailable right now. Please try again."
  );
}

// --- Random helpers -------------------------------------------------------

export function randomItem<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// --- Shared quick-pick + Random control -----------------------------------

// A preset re-rolls a fresh set of values every time it is picked, so the
// same label produces a different (but on-theme) result on each selection.
export type Preset<T> = { label: string; roll: () => T };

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
            if (preset) onPreset(preset.roll());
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

// --- NPC presets ----------------------------------------------------------

export type NpcPreset = { prompt: string; locationType?: string; tone?: string };

type NpcTheme = {
  label: string;
  base: string;
  locationType: string;
  tones: readonly string[];
  traits: readonly string[];
  hooks: readonly string[];
};

const NPC_THEMES: readonly NpcTheme[] = [
  {
    label: "Tavern keeper",
    base: "tavern keeper",
    locationType: "Tavern",
    tones: ["Friendly", "Warm", "Gossipy", "Wry"],
    traits: [
      "warm",
      "gossipy",
      "ruddy-faced",
      "jovial",
      "sharp-eared",
      "world-weary",
      "quick-witted",
      "barrel-chested",
    ],
    hooks: [
      "who knows everyone's business",
      "trading rumors for a free round",
      "hiding a fugitive down in the cellar",
      "who hears every secret whispered over ale",
      "nursing a quiet grudge against the local lord",
      "always one bad night from bankruptcy",
      "with a back room only regulars know about",
      "who collects stories from passing travelers",
    ],
  },
  {
    label: "Blacksmith",
    base: "blacksmith",
    locationType: "Forge",
    tones: ["Gruff", "Stern", "Reserved", "Wry"],
    traits: [
      "grizzled",
      "soot-stained",
      "barrel-chested",
      "one-eyed",
      "tireless",
      "scarred",
      "brooding",
      "broad-shouldered",
    ],
    hooks: [
      "with a mysterious past and a secret commission",
      "hammering out blades for a buyer they won't name",
      "haunted by a weapon they once forged",
      "chasing a rare ore from the deep mountains",
      "who owes a dangerous debt to the wrong people",
      "rumored to have once armed a king",
      "guarding a half-finished masterwork",
      "who only works the forge by moonlight",
    ],
  },
  {
    label: "Town guard",
    base: "town guard captain",
    locationType: "Gatehouse",
    tones: ["Stern", "Gruff", "Dutiful", "Cynical"],
    traits: [
      "weary",
      "by-the-book",
      "battle-scarred",
      "overworked",
      "sharp-eyed",
      "grizzled",
      "cynical",
      "iron-jawed",
    ],
    hooks: [
      "stretched thin by recent troubles",
      "quietly taking bribes to look the other way",
      "hunting a killer the captain refuses to chase",
      "who suspects corruption rotting the watch",
      "counting the days to a hard-earned retirement",
      "covering for a patrol that never came back",
      "haunted by an order they once obeyed",
      "who knows exactly which laws are worth bending",
    ],
  },
  {
    label: "Traveling merchant",
    base: "traveling merchant",
    locationType: "Market",
    tones: ["Charming", "Cunning", "Jovial", "Smooth"],
    traits: [
      "silver-tongued",
      "flamboyant",
      "road-worn",
      "fast-talking",
      "exotic",
      "shrewd",
      "ever-smiling",
      "soft-spoken",
    ],
    hooks: [
      "peddling exotic and questionable wares",
      "with a wagon of curios from distant lands",
      "who can find anything you want — for a price",
      "smuggling something beneath the floorboards",
      "fleeing a deal that went very sour",
      "hunting a buyer for one priceless item",
      "who deals in secrets as readily as silk",
      "trailed by unpaid debts in three cities",
    ],
  },
  {
    label: "Hedge wizard",
    base: "hedge wizard",
    locationType: "Cottage",
    tones: ["Whimsical", "Eccentric", "Dreamy", "Cryptic"],
    traits: [
      "eccentric",
      "absent-minded",
      "bramble-haired",
      "soft-spoken",
      "wild-eyed",
      "ink-stained",
      "half-mad",
      "gentle",
    ],
    hooks: [
      "brewing potions in a cluttered cottage",
      "who lost a spellbook they desperately need back",
      "convinced the stars are whispering to them",
      "trading remedies for the strangest ingredients",
      "guarding an experiment that must not be disturbed",
      "who chats with a familiar no one else can see",
      "searching for an apprentice worthy of a secret",
      "haunted by a spell that went terribly wrong",
    ],
  },
  {
    label: "Innkeeper",
    base: "innkeeper",
    locationType: "Inn",
    tones: ["Warm", "Motherly", "Cheerful", "Kind"],
    traits: [
      "motherly",
      "fussy",
      "kind-eyed",
      "no-nonsense",
      "cheerful",
      "watchful",
      "grandmotherly",
      "soft-hearted",
    ],
    hooks: [
      "who treats every guest like family",
      "keeping a private ledger of guests' secrets",
      "with a room that's always 'just been taken'",
      "sheltering someone from the cold world outside",
      "who remembers a guest that never checked out",
      "running the only safe house for miles around",
      "worried sick about a guest who won't leave",
      "who trades a warm bed for a good story",
    ],
  },
  {
    label: "Thieves' guild fence",
    base: "thieves' guild fence",
    locationType: "Back alley",
    tones: ["Sinister", "Cagey", "Cold", "Sly"],
    traits: [
      "cautious",
      "smooth-talking",
      "twitchy",
      "well-connected",
      "soft-spoken",
      "scarred",
      "ever-watchful",
      "cold-eyed",
    ],
    hooks: [
      "who deals in stolen goods and secrets",
      "moving a hot item too dangerous to keep",
      "who knows the price of every face in the city",
      "skimming from the guild and praying no one notices",
      "with a buyer for anything — no questions asked",
      "hunted by a former partner gone straight",
      "guarding a list that could topple the guild",
      "who trades in favors more than in coin",
    ],
  },
  {
    label: "Temple acolyte",
    base: "temple acolyte",
    locationType: "Temple",
    tones: ["Earnest", "Devout", "Troubled", "Gentle"],
    traits: [
      "devout",
      "wide-eyed",
      "soft-spoken",
      "doubting",
      "fervent",
      "gentle",
      "sleepless",
      "dutiful",
    ],
    hooks: [
      "wrestling with a crisis of faith",
      "who witnessed something they can't explain",
      "hiding a forbidden text in their cell",
      "convinced the high priest is hiding something",
      "praying for a sign that won't come",
      "who tends the sick and asks nothing in return",
      "haunted by a vision of what is to come",
      "torn between their vows and a forbidden love",
    ],
  },
  {
    label: "Noble heir",
    base: "noble heir",
    locationType: "Manor",
    tones: ["Haughty", "Aloof", "Ambitious", "Petulant"],
    traits: [
      "spoiled",
      "restless",
      "sharp-tongued",
      "naive",
      "ambitious",
      "sheltered",
      "reckless",
      "charming",
    ],
    hooks: [
      "desperate to prove themselves",
      "secretly fleeing an arranged marriage",
      "who gambled away the family fortune",
      "quietly plotting against their own house",
      "chasing the adventure their parents forbid",
      "hiding a scandal that could ruin everything",
      "convinced they're heir to far more than a title",
      "who keeps trusting all the wrong friends",
    ],
  },
];

export const NPC_PRESETS: Preset<NpcPreset>[] = NPC_THEMES.map((t) => ({
  label: t.label,
  roll: () => ({
    prompt: `A ${randomItem(t.traits)} ${t.base} ${randomItem(t.hooks)}`,
    locationType: t.locationType,
    tone: randomItem(t.tones),
  }),
}));

// --- Encounter presets ----------------------------------------------------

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

type EncounterTheme = {
  label: string;
  terrains: readonly string[];
  difficulties: readonly EncounterDifficulty[];
};

const ENCOUNTER_THEMES: readonly EncounterTheme[] = [
  {
    label: "Forest ambush",
    terrains: [
      "a dense pine forest",
      "an ancient overgrown wood",
      "a misty woodland trail",
      "a sun-dappled forest glade",
    ],
    difficulties: ["easy", "medium", "hard"],
  },
  {
    label: "Dungeon delve",
    terrains: [
      "a crumbling dungeon",
      "a flooded dungeon level",
      "a trap-laden dungeon vault",
      "a forgotten dungeon complex",
    ],
    difficulties: ["medium", "hard", "deadly"],
  },
  {
    label: "Swamp horror",
    terrains: [
      "a fetid swamp",
      "a sunken bog",
      "a mist-shrouded marsh",
      "a leech-infested fen",
    ],
    difficulties: ["hard", "deadly"],
  },
  {
    label: "Mountain pass",
    terrains: [
      "a windswept mountain pass",
      "a narrow cliffside trail",
      "a snowbound high pass",
      "a rockslide-choked ravine",
    ],
    difficulties: ["easy", "medium", "hard"],
  },
  {
    label: "Coastal raid",
    terrains: [
      "storm-battered coastal cliffs",
      "a rocky tidal cove",
      "a wreck-strewn shoreline",
      "windswept sea cliffs",
    ],
    difficulties: ["medium", "hard"],
  },
  {
    label: "Desert ruins",
    terrains: [
      "sand-choked desert ruins",
      "a sun-scorched ruined temple",
      "a half-buried desert tomb",
      "dune-swept crumbling ruins",
    ],
    difficulties: ["medium", "hard"],
  },
  {
    label: "Frozen tundra",
    terrains: [
      "a howling frozen tundra",
      "an icebound wasteland",
      "a blizzard-swept plain",
      "the cracking edge of a glacier",
    ],
    difficulties: ["medium", "hard", "deadly"],
  },
  {
    label: "City alley brawl",
    terrains: [
      "a cramped city alley",
      "crowded market streets",
      "a rain-slick back alley",
      "a torchlit slum district",
    ],
    difficulties: ["easy", "medium"],
  },
];

export const ENCOUNTER_PRESETS: Preset<EncounterPreset>[] = ENCOUNTER_THEMES.map(
  (t) => ({
    label: t.label,
    roll: () => ({
      terrain: randomItem(t.terrains),
      difficulty: randomItem(t.difficulties),
    }),
  }),
);

// --- Magic item presets ---------------------------------------------------

export type MagicItemPreset = { description: string; rarity: string };

const MAGIC_ITEM_THEMES: readonly {
  label: string;
  forms: readonly string[];
  materials: readonly string[];
  effects: readonly string[];
  rarities: readonly string[];
}[] = [
  {
    label: "Cursed weapon",
    forms: ["longsword", "dagger", "warhammer", "greataxe", "glaive"],
    materials: [
      "black volcanic glass",
      "ever-cold iron",
      "petrified dragonbone",
      "weeping rust-red steel",
    ],
    effects: [
      "that drinks the light around it",
      "that whispers the names of those it has slain",
      "that grows hungrier with every kill",
      "scarred by a fire that never truly went out",
    ],
    rarities: ["rare", "very rare", "legendary"],
  },
  {
    label: "Arcane focus",
    forms: [
      "quarterstaff",
      "crystal orb",
      "carved horn",
      "iron-bound tome",
      "wand of pale wood",
    ],
    materials: [
      "living silver",
      "starfall meteorite",
      "woven shadow",
      "knotted heartwood",
    ],
    effects: [
      "etched with runes that rearrange when unwatched",
      "that hums faintly when magic is near",
      "wreathed in a smell of rain and ozone",
      "that glows brighter as its charges are spent",
    ],
    rarities: ["uncommon", "rare", "very rare"],
  },
  {
    label: "Protective ward",
    forms: [
      "amulet",
      "signet ring",
      "circlet",
      "hooded cloak",
      "pair of gauntlets",
      "kite shield",
    ],
    materials: [
      "moon-pale ivory",
      "deep-sea coral",
      "frost-veined steel",
      "sun-warmed brass",
    ],
    effects: [
      "that turns cold an instant before danger",
      "that mends its own cracks overnight",
      "that remembers the last blow it stopped",
      "warm to the touch when allies are near",
    ],
    rarities: ["common", "uncommon", "rare"],
  },
  {
    label: "Curious trinket",
    forms: [
      "set of bone dice",
      "tarnished mirror",
      "feathered mask",
      "wax-sealed vial",
      "music box",
      "brass key",
    ],
    materials: [
      "weeping amber",
      "living silver",
      "moon-pale ivory",
      "woven shadow",
    ],
    effects: [
      "that casts no reflection at all",
      "that shows a face that is not yours",
      "that plays a tune no one recalls teaching it",
      "that points always toward something lost",
    ],
    rarities: ["common", "uncommon", "rare"],
  },
  {
    label: "Relic of the wild",
    forms: [
      "antlered circlet",
      "carved horn",
      "gnarled staff",
      "cloak of woven leaves",
      "ironwood bow",
    ],
    materials: [
      "knotted heartwood",
      "deep-sea coral",
      "petrified dragonbone",
      "moon-pale ivory",
    ],
    effects: [
      "wrapped in vines that bloom only in moonlight",
      "that smells of deep forest after rain",
      "that stirs to the call of distant beasts",
      "warm with the pulse of something living",
    ],
    rarities: ["uncommon", "rare", "very rare"],
  },
];

export const MAGIC_ITEM_PRESETS: readonly Preset<MagicItemPreset>[] =
  MAGIC_ITEM_THEMES.map((t) => ({
    label: t.label,
    roll: () => ({
      description: `A ${randomItem(t.materials)} ${randomItem(t.forms)} ${randomItem(t.effects)}`,
      rarity: randomItem(t.rarities),
    }),
  }));

// --- Hook presets ---------------------------------------------------------

export type HookPreset = { theme: string };

const HOOK_THEMES: readonly { label: string; themes: readonly string[] }[] = [
  {
    label: "Political intrigue",
    themes: [
      "Political intrigue and betrayal among rival noble houses",
      "A web of blackmail tightening around the royal court",
      "A succession crisis as a dying ruler names no heir",
      "A forged treaty meant to spark a war",
      "Assassins moving against an outspoken senator",
      "A spy ring selling secrets to a foreign power",
      "A rigged election dividing a once-proud city",
    ],
  },
  {
    label: "Ancient evil stirs",
    themes: [
      "An ancient evil long sealed away begins to stir",
      "A slumbering titan whose dreams warp the land",
      "Cracks spreading across a prison older than memory",
      "An eclipse heralding a forgotten god's return",
      "A relic awakening with a hunger for souls",
      "Whispers leaking from a tomb that should have stayed shut",
      "A blight creeping out from a buried temple",
    ],
  },
  {
    label: "Missing persons",
    themes: [
      "A string of mysterious disappearances in a frightened town",
      "Children vanishing from their beds without a trace",
      "An entire village gone silent overnight",
      "Travelers who never arrive at the next town",
      "A search party that went looking and never returned",
      "People returning home... but somehow wrong",
      "Fresh graves dug for those still living",
    ],
  },
  {
    label: "Cult uprising",
    themes: [
      "A secret cult working to summon their dark patron",
      "Robed figures recruiting the town's most desperate",
      "A charismatic prophet promising salvation for a price",
      "Ritual sites appearing at the city's edges",
      "A cult that has quietly infiltrated the local watch",
      "Sacrifices timed to a coming blood moon",
      "A heresy spreading faster than the temple can stop it",
    ],
  },
  {
    label: "Daring heist",
    themes: [
      "A daring heist against a heavily guarded vault",
      "A one-night theft from a paranoid archmage",
      "Stealing a crown jewel during a public festival",
      "Breaking into a prison to free — or silence — a witness",
      "Lifting a ledger that could topple a powerful guild",
      "A con to swindle a corrupt merchant prince",
      "Cracking a vault that has never once been breached",
    ],
  },
  {
    label: "Cursed bloodline",
    themes: [
      "A cursed bloodline haunted by the sins of its ancestors",
      "An heir who transforms under the full moon",
      "A family portrait whose subjects keep dying",
      "A debt to a fiend coming due across generations",
      "A manor that claims one heir in every age",
      "A birthmark that marks its bearer for doom",
      "An inheritance that no one dares to claim",
    ],
  },
  {
    label: "War on the horizon",
    themes: [
      "Two nations sliding toward an inevitable war",
      "A border skirmish threatening to ignite a continent",
      "Mercenary companies massing for an unknown patron",
      "A peace summit one betrayal away from collapse",
      "A stolen heir used as a pretext for invasion",
      "Refugees fleeing an army no one can name",
      "A warlord uniting the savage frontier tribes",
    ],
  },
  {
    label: "Planar rift",
    themes: [
      "A tear in reality leaking creatures from another plane",
      "A town slowly slipping into the Feywild",
      "Devils bargaining through a crack in the world",
      "Nights where the dead walk as the veil thins",
      "A storm that drops impossible things from the sky",
      "A door that opens onto a different world each dawn",
      "Elemental chaos bleeding into the material plane",
    ],
  },
];

export const HOOK_PRESETS: Preset<HookPreset>[] = HOOK_THEMES.map((t) => ({
  label: t.label,
  roll: () => ({ theme: randomItem(t.themes) }),
}));

// --- Settlement presets ---------------------------------------------------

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

type SettlementTheme = {
  label: string;
  descriptions: readonly string[];
  sizes: readonly SettlementSizeValue[];
};

const SETTLEMENT_THEMES: readonly SettlementTheme[] = [
  {
    label: "Fishing village",
    descriptions: [
      "A frosty fishing village clinging to a northern fjord",
      "A weather-beaten fishing village of salt and netting",
      "A sleepy fishing village where gulls outnumber folk",
      "A fishing village wary of what the tide drags in",
    ],
    sizes: ["hamlet", "village"],
  },
  {
    label: "Trade town",
    descriptions: [
      "A bustling crossroads trade town where every road meets",
      "A prosperous trade town grown fat on caravan tolls",
      "A trade town where a dozen tongues haggle at once",
      "A trade town quietly run by its merchant guilds",
    ],
    sizes: ["town", "city"],
  },
  {
    label: "Mining outpost",
    descriptions: [
      "A rough mining outpost carved into a mountainside",
      "A soot-stained mining outpost dug far too deep",
      "A mining outpost guarding a nearly played-out vein",
      "A mining outpost that struck something it shouldn't have",
    ],
    sizes: ["hamlet", "village"],
  },
  {
    label: "Capital city",
    descriptions: [
      "A sprawling capital city of marble spires and crowded markets",
      "A proud capital city ringed by ancient walls",
      "A capital city where intrigue fills every hall",
      "A capital city straining under its own grandeur",
    ],
    sizes: ["city", "metropolis"],
  },
  {
    label: "Forest hamlet",
    descriptions: [
      "A secluded hamlet hidden deep within an ancient forest",
      "A forest hamlet that stubbornly keeps to the old ways",
      "A hamlet of woodcutters wary of the deep wood",
      "A moss-roofed hamlet half-swallowed by the trees",
    ],
    sizes: ["hamlet", "village"],
  },
  {
    label: "Desert oasis",
    descriptions: [
      "A sun-baked oasis town surviving on a single sacred spring",
      "A caravan oasis where every drop of water is rationed",
      "An oasis town built atop forgotten ruins",
      "An oasis town that bows to no desert warlord",
    ],
    sizes: ["village", "town"],
  },
  {
    label: "Port metropolis",
    descriptions: [
      "A teeming port metropolis ruled by merchant princes",
      "A fog-wreathed port metropolis of a thousand ships",
      "A port metropolis where the docks never sleep",
      "A port metropolis riddled with smugglers' tunnels",
    ],
    sizes: ["city", "metropolis"],
  },
  {
    label: "Border fortress",
    descriptions: [
      "A grim border fortress town bracing for invasion",
      "A border fortress town that has never known peace",
      "A fortress town watching a restless frontier",
      "A border fortress town swollen with refugees",
    ],
    sizes: ["town", "city"],
  },
];

export const SETTLEMENT_PRESETS: Preset<SettlementPreset>[] =
  SETTLEMENT_THEMES.map((t) => ({
    label: t.label,
    roll: () => ({
      description: randomItem(t.descriptions),
      size: randomItem(t.sizes),
    }),
  }));

// --- Map presets ----------------------------------------------------------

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

type MapTheme = {
  label: string;
  descriptions: readonly string[];
  environment: string;
  sizes: readonly MapSizeValue[];
};

const MAP_THEMES: readonly MapTheme[] = [
  {
    label: "Goblin warren",
    descriptions: [
      "A ruined goblin warren in a flooded cave system",
      "A reeking goblin warren of bone totems and traps",
      "A goblin warren burrowed beneath old ruins",
      "A goblin warren lit by guttering cookfires",
    ],
    environment: "cavern",
    sizes: ["medium", "large"],
  },
  {
    label: "Ancient crypt",
    descriptions: [
      "A torch-lit crypt of forgotten kings, sealed for centuries",
      "A cobwebbed crypt where the dead refuse to rest",
      "A flooded crypt of cracked and toppled sarcophagi",
      "A crypt whose halls seem to rearrange in the dark",
    ],
    environment: "crypt",
    sizes: ["small", "medium"],
  },
  {
    label: "Forest clearing",
    descriptions: [
      "A moonlit forest clearing around a ring of standing stones",
      "A fog-laced clearing where the trees lean inward",
      "A forest clearing scarred by an old battle",
      "A clearing around a spring the locals fear",
    ],
    environment: "forest",
    sizes: ["small", "medium"],
  },
  {
    label: "Bandit camp",
    descriptions: [
      "A fortified bandit camp behind a wooden palisade",
      "A bandit camp of patched tents and stolen goods",
      "A bandit camp straddling a vital trade road",
      "A bandit camp clinging to a ruined watchtower",
    ],
    environment: "wilderness",
    sizes: ["medium", "large"],
  },
  {
    label: "Wizard's tower",
    descriptions: [
      "The cluttered upper chamber of a mad wizard's tower",
      "A wizard's tower humming with unstable magic",
      "A wizard's study choked with books and beakers",
      "A wizard's tower where rooms defy their own walls",
    ],
    environment: "interior",
    sizes: ["small", "medium"],
  },
  {
    label: "Frozen cavern",
    descriptions: [
      "A glittering ice cavern with treacherous frozen pools",
      "An ice cavern echoing with distant, ominous cracks",
      "A frozen cavern entombing something very ancient",
      "An ice cavern of blue light and brittle bridges",
    ],
    environment: "cavern",
    sizes: ["medium", "large"],
  },
  {
    label: "Dragon's lair",
    descriptions: [
      "A vast volcanic cavern serving as a dragon's lair",
      "A dragon's lair heaped with scorched treasure",
      "A dragon's lair of sulfur vents and bone piles",
      "A cliffside dragon's lair open to the open sky",
    ],
    environment: "cavern",
    sizes: ["large"],
  },
  {
    label: "Castle courtyard",
    descriptions: [
      "A grand castle courtyard ringed by high battlements",
      "A castle courtyard set for a tense parley",
      "A storm-lashed castle courtyard under siege",
      "A moonlit courtyard with far too many shadows",
    ],
    environment: "exterior",
    sizes: ["medium", "large"],
  },
];

export const MAP_PRESETS: Preset<MapPreset>[] = MAP_THEMES.map((t) => ({
  label: t.label,
  roll: () => ({
    description: randomItem(t.descriptions),
    size: randomItem(t.sizes),
    environment: t.environment,
  }),
}));

// --- Treasure presets -----------------------------------------------------

export type TreasureTierValue = "0-4" | "5-10" | "11-16" | "17+";
export const TREASURE_TIER_VALUES: readonly TreasureTierValue[] = [
  "0-4",
  "5-10",
  "11-16",
  "17+",
];

export type TreasurePreset = { tier: TreasureTierValue; theme: string };

type TreasureTheme = {
  label: string;
  themes: readonly string[];
  tiers: readonly TreasureTierValue[];
};

const TREASURE_THEMES: readonly TreasureTheme[] = [
  {
    label: "Pirate's cache",
    themes: [
      "A drowned pirate's barnacle-crusted cache",
      "A pirate captain's deeply buried sea-chest",
      "A smuggler's cache hidden in a sea cave",
      "Plunder spilled from a sunken galleon",
    ],
    tiers: ["0-4", "5-10"],
  },
  {
    label: "Dragon's hoard",
    themes: [
      "A legendary dragon's mountainous hoard",
      "A wyrm's hoard heaped up over centuries",
      "A dragon's hoard bound by ancient wards",
      "A hoard of scorched crowns and melted gold",
    ],
    tiers: ["11-16", "17+"],
  },
  {
    label: "Goblin loot",
    themes: [
      "A grubby pile of goblin plunder",
      "A goblin warlord's stolen trinkets",
      "A goblin stash of shiny odds and ends",
      "Loot the goblins raided from a caravan",
    ],
    tiers: ["0-4"],
  },
  {
    label: "Noble's vault",
    themes: [
      "A noble family's hidden vault of heirlooms",
      "The sealed vault of a disgraced noble house",
      "A locked vault of jewels and old deeds",
      "A noble's vault hidden from hungry creditors",
    ],
    tiers: ["11-16", "17+"],
  },
  {
    label: "Tomb treasure",
    themes: [
      "Funerary treasures from an ancient tomb",
      "The grave-goods of a long-forgotten king",
      "Offerings sealed within a royal tomb",
      "Burial wealth cursed to its keeper",
    ],
    tiers: ["5-10", "11-16"],
  },
  {
    label: "Wizard's reagents",
    themes: [
      "A wizard's trove of rare reagents and curios",
      "A mage's locked cabinet of strange oddments",
      "A wizard's stash of scrolls and components",
      "An alchemist's shelf of priceless ingredients",
    ],
    tiers: ["5-10", "11-16"],
  },
  {
    label: "Cult offerings",
    themes: [
      "Dark offerings hoarded by a forgotten cult",
      "Tithes gathered at a hidden shrine",
      "A cult's reliquary of unholy relics",
      "Sacrificial wealth piled before a grim idol",
    ],
    tiers: ["5-10", "11-16"],
  },
  {
    label: "Bandit stash",
    themes: [
      "A bandit gang's pooled stolen stash",
      "A highwayman's carefully hidden loot",
      "A bandit camp's heap of plunder",
      "Stolen goods waiting on a fence",
    ],
    tiers: ["0-4", "5-10"],
  },
];

export const TREASURE_PRESETS: Preset<TreasurePreset>[] = TREASURE_THEMES.map(
  (t) => ({
    label: t.label,
    roll: () => ({
      theme: randomItem(t.themes),
      tier: randomItem(t.tiers),
    }),
  }),
);

// --- Trap presets ---------------------------------------------------------

export type TrapSeverityValue = "setback" | "dangerous" | "deadly";
export const TRAP_SEVERITY_VALUES: readonly TrapSeverityValue[] = [
  "setback",
  "dangerous",
  "deadly",
];

export type TrapPreset = { prompt: string; severity: TrapSeverityValue };

type TrapTheme = {
  label: string;
  prompts: readonly string[];
  severities: readonly TrapSeverityValue[];
};

const TRAP_THEMES: readonly TrapTheme[] = [
  {
    label: "Spiked pit",
    prompts: [
      "A concealed spiked pit beneath loose floorboards",
      "A camouflaged pit lined with rusted spikes",
      "A pit trap hidden under a false rug",
      "A deep spiked pit sprung by a pressure plate",
    ],
    severities: ["dangerous", "deadly"],
  },
  {
    label: "Poison darts",
    prompts: [
      "Pressure-plate poison darts lining a narrow hall",
      "Hidden slots that spit venom-tipped needles",
      "A tripwire loosing a volley of poison darts",
      "Wall holes spraying darts across a doorway",
    ],
    severities: ["setback", "dangerous"],
  },
  {
    label: "Collapsing bridge",
    prompts: [
      "A rope bridge rigged to collapse over a chasm",
      "A stone bridge weakened to give way underfoot",
      "A bridge whose planks drop into a deep ravine",
      "A collapsing span over a rushing torrent",
    ],
    severities: ["dangerous", "deadly"],
  },
  {
    label: "Flame jets",
    prompts: [
      "Hidden nozzles that gout flame across a corridor",
      "Floor vents that erupt in roaring gouts of fire",
      "A rune-triggered wall of searing flame",
      "Jets of fire timed to a marching rhythm",
    ],
    severities: ["dangerous", "deadly"],
  },
  {
    label: "Swinging blade",
    prompts: [
      "A pendulum blade triggered by a tripwire",
      "Scything blades that sweep a narrow hall",
      "A blade trap hidden within a doorway arch",
      "Twin axes that swing down from the ceiling",
    ],
    severities: ["setback", "dangerous"],
  },
  {
    label: "Sleeping gas",
    prompts: [
      "A sealed room that floods with sleeping gas",
      "Vents releasing a thick soporific mist",
      "A chest that bursts with knockout fumes",
      "A corridor that slowly fills with sweet gas",
    ],
    severities: ["setback", "dangerous"],
  },
  {
    label: "Crushing walls",
    prompts: [
      "Walls that slowly grind inward to crush intruders",
      "A room whose ceiling descends like a press",
      "Walls closing to seal and crush the unwary",
      "A shrinking chamber with no obvious exit",
    ],
    severities: ["dangerous", "deadly"],
  },
  {
    label: "Alarm rune",
    prompts: [
      "A glowing rune that shrieks and summons guards",
      "A glyph that wails the moment it is crossed",
      "A warding rune that alerts the whole keep",
      "A silent alarm that calls in reinforcements",
    ],
    severities: ["setback", "dangerous"],
  },
];

export const TRAP_PRESETS: Preset<TrapPreset>[] = TRAP_THEMES.map((t) => ({
  label: t.label,
  roll: () => ({
    prompt: randomItem(t.prompts),
    severity: randomItem(t.severities),
  }),
}));

// --- Table presets --------------------------------------------------------

export type TableTypeValue = "random-encounter" | "travel-event" | "weather";
export const TABLE_TYPE_VALUES: readonly TableTypeValue[] = [
  "random-encounter",
  "travel-event",
  "weather",
];
export const TABLE_DIE_VALUES = [8, 12, 20] as const;

export type TablePreset = { region: string; tableType: TableTypeValue };

type TableTheme = {
  label: string;
  regions: readonly string[];
  tableTypes: readonly TableTypeValue[];
};

const TABLE_THEMES: readonly TableTheme[] = [
  {
    label: "Mountain passes",
    regions: [
      "The Stonefang mountain passes",
      "The wind-scoured Cragspine passes",
      "The treacherous Frosthorn switchbacks",
      "The avalanche-prone Greypeak trail",
    ],
    tableTypes: ["random-encounter", "weather"],
  },
  {
    label: "Forest road",
    regions: [
      "The old forest road through the Whisperwood",
      "The overgrown Thornwild track",
      "The shaded Elderleaf trade road",
      "The haunted path through Gloomwood",
    ],
    tableTypes: ["travel-event", "random-encounter"],
  },
  {
    label: "Coastal storms",
    regions: [
      "The storm-lashed Saltmist coast",
      "The wreck-strewn Graveside shore",
      "The squall-battered Tideglass cliffs",
      "The fog-bound Mariner's Reach",
    ],
    tableTypes: ["weather", "travel-event"],
  },
  {
    label: "Desert crossing",
    regions: [
      "The scorching Ashen Waste",
      "The shifting dunes of the Sunfall Desert",
      "The bone-dry Embersand expanse",
      "The mirage-haunted Glasslands",
    ],
    tableTypes: ["travel-event", "weather"],
  },
  {
    label: "Haunted marsh",
    regions: [
      "The fog-choked Mournmire marsh",
      "The wisp-lit depths of Blackfen",
      "The sunken ruins of Sorrowmere",
      "The leech-ridden Gloammarsh",
    ],
    tableTypes: ["random-encounter", "travel-event"],
  },
  {
    label: "City underbelly",
    regions: [
      "The crime-ridden docks district",
      "The lantern-lit thieves' quarter",
      "The smoke-choked foundry slums",
      "The tangled alleys of the Old Town",
    ],
    tableTypes: ["random-encounter", "travel-event"],
  },
  {
    label: "Frozen north",
    regions: [
      "The frozen reaches beyond the Frostwall",
      "The blizzard-swept Hethland steppes",
      "The ice-locked Rimecoast",
      "The aurora-lit Whitewaste",
    ],
    tableTypes: ["weather", "random-encounter"],
  },
  {
    label: "Underdark tunnels",
    regions: [
      "The lightless Underdark tunnels",
      "The fungus-choked Deeproads",
      "The echoing caverns below Mount Hald",
      "The spider-haunted Gloomdeep",
    ],
    tableTypes: ["random-encounter", "travel-event"],
  },
];

export const TABLE_PRESETS: Preset<TablePreset>[] = TABLE_THEMES.map((t) => ({
  label: t.label,
  roll: () => ({
    region: randomItem(t.regions),
    tableType: randomItem(t.tableTypes),
  }),
}));

// --- Quest presets --------------------------------------------------------

export type QuestPreset = { premise: string; tone?: string };

type QuestTheme = {
  label: string;
  premises: readonly string[];
  tones: readonly string[];
};

const QUEST_THEMES: readonly QuestTheme[] = [
  {
    label: "Cult summoning",
    premises: [
      "A cult is summoning a star-spawn beneath the city",
      "A cult races to finish a ritual before the blood moon",
      "A doomsday cult has stolen the relics for a summoning",
      "A cult seeks three keys to free their imprisoned god",
    ],
    tones: ["Grimdark", "Cosmic horror", "Apocalyptic"],
  },
  {
    label: "Stolen heirloom",
    premises: [
      "A noble's priceless heirloom has been stolen by a rival",
      "A treasured relic vanished the night of the grand gala",
      "A family heirloom has resurfaced in a fence's shop",
      "A stolen heirloom hides a secret worth killing for",
    ],
    tones: ["Intrigue", "Mystery", "Lighthearted"],
  },
  {
    label: "Rescue mission",
    premises: [
      "Villagers have been dragged off to a monster's lair",
      "A captured ally is held deep in an enemy stronghold",
      "Miners are trapped behind a cave-in — with something else",
      "Children were taken in the night by unknown raiders",
    ],
    tones: ["Heroic", "Gritty", "Tense"],
  },
  {
    label: "Dragon threat",
    premises: [
      "A young dragon has begun terrorizing the countryside",
      "A dragon demands a ruinous tribute from the town",
      "A wounded dragon has grown desperate and cruel",
      "A dragon stirs after a century of deep slumber",
    ],
    tones: ["Epic", "Heroic", "Grim"],
  },
  {
    label: "Haunted manor",
    premises: [
      "A grand manor is plagued by a vengeful spirit",
      "A manor's new owners are vanishing one by one",
      "A haunted manor refuses to let its guests leave",
      "An old manor's restless ghosts beg for justice",
    ],
    tones: ["Gothic horror", "Mystery", "Melancholy"],
  },
  {
    label: "Lost expedition",
    premises: [
      "An expedition into ancient ruins has gone silent",
      "A research party vanished mapping the deep jungle",
      "A lost expedition's last letter spoke of a discovery",
      "A rescue team must find what the first one woke",
    ],
    tones: ["Mystery", "Exploration", "Ominous"],
  },
  {
    label: "Rebellion brewing",
    premises: [
      "An oppressed town is on the brink of open rebellion",
      "A tyrant's crushing new tax has pushed the people too far",
      "Rebels need outsiders to spark their uprising",
      "A rebellion needs hard proof of the lord's crimes",
    ],
    tones: ["Gritty", "Heroic", "Tragic"],
  },
  {
    label: "Planar incursion",
    premises: [
      "Fiends are slipping through a weakening planar seal",
      "A rift is slowly pulling the town into another world",
      "Elementals rampage where reality has torn open",
      "Devils bargain for souls through a widening crack",
    ],
    tones: ["Apocalyptic", "Cosmic horror", "Epic"],
  },
];

export const QUEST_PRESETS: Preset<QuestPreset>[] = QUEST_THEMES.map((t) => ({
  label: t.label,
  roll: () => ({
    premise: randomItem(t.premises),
    tone: randomItem(t.tones),
  }),
}));

// --- Puzzle presets -------------------------------------------------------

export type PuzzleDifficultyValue = "easy" | "medium" | "hard";
export const PUZZLE_DIFFICULTY_VALUES: readonly PuzzleDifficultyValue[] = [
  "easy",
  "medium",
  "hard",
];

export type PuzzleTypeValue =
  | "riddle"
  | "mechanical"
  | "logic"
  | "environmental"
  | "magical";
export const PUZZLE_TYPE_VALUES: readonly PuzzleTypeValue[] = [
  "riddle",
  "mechanical",
  "logic",
  "environmental",
  "magical",
];

export type PuzzlePreset = {
  prompt: string;
  difficulty: PuzzleDifficultyValue;
  puzzleType: PuzzleTypeValue;
};

type PuzzleTheme = {
  label: string;
  prompts: readonly string[];
  difficulties: readonly PuzzleDifficultyValue[];
  puzzleTypes: readonly PuzzleTypeValue[];
};

const PUZZLE_THEMES: readonly PuzzleTheme[] = [
  {
    label: "Sphinx's riddle",
    prompts: [
      "A stone sphinx bars the door until its riddle is answered",
      "An ancient guardian poses a riddle in exchange for passage",
      "A carved face whispers a riddle to any who approach the gate",
      "A spectral sphinx demands the right answer or none may pass",
    ],
    difficulties: ["easy", "medium", "hard"],
    puzzleTypes: ["riddle"],
  },
  {
    label: "Pressure plates",
    prompts: [
      "A grid of pressure plates must be crossed in the correct order",
      "Tiles light up in a sequence the party must repeat by stepping",
      "A floor of runed plates only some of which are safe to tread",
      "Stone tiles that must be weighted in the right pattern at once",
    ],
    difficulties: ["medium", "hard"],
    puzzleTypes: ["mechanical", "logic"],
  },
  {
    label: "Elemental locks",
    prompts: [
      "Four elemental sigils must be activated in the proper order",
      "Braziers of fire, water, earth, and air must be lit just so",
      "A door sealed by four elemental keys hidden around the room",
      "Elemental crystals that must be matched to their pedestals",
    ],
    difficulties: ["medium", "hard"],
    puzzleTypes: ["magical", "logic"],
  },
  {
    label: "Mirror reflections",
    prompts: [
      "Mirrors must be rotated to bend a beam of light to its mark",
      "A shaft of sunlight must be redirected to open a sealed vault",
      "Reflective panels that route a magical ray across the chamber",
      "A prism puzzle splitting light into colors to match locks",
    ],
    difficulties: ["medium", "hard"],
    puzzleTypes: ["mechanical", "magical"],
  },
  {
    label: "Weighted scales",
    prompts: [
      "A great scale must be balanced with the correct offerings",
      "Statues hold scales that must be evened to unlock the way",
      "Weights of unknown value must be balanced to open a door",
      "A balance puzzle weighing truth against a feather of stone",
    ],
    difficulties: ["easy", "medium"],
    puzzleTypes: ["logic", "mechanical"],
  },
  {
    label: "Singing statues",
    prompts: [
      "Statues that must be made to sing the correct chord in turn",
      "Musical pillars that play a tune the party must complete",
      "Carved bards whose notes must be sounded in the right order",
      "A chamber of chimes that opens only to the proper melody",
    ],
    difficulties: ["easy", "medium"],
    puzzleTypes: ["logic", "magical"],
  },
  {
    label: "Flooding chamber",
    prompts: [
      "A chamber slowly floods while the party works the valves",
      "Water rises as the party races to solve the drainage puzzle",
      "Sluice gates must be opened in sequence before the room fills",
      "A sinking room whose pumps must be set right to escape",
    ],
    difficulties: ["medium", "hard"],
    puzzleTypes: ["environmental", "mechanical"],
  },
  {
    label: "Constellation map",
    prompts: [
      "A ceiling of stars must be aligned to a forgotten constellation",
      "Glowing star-stones to be arranged into the correct sign",
      "A planetarium whose orbs must mirror the night sky",
      "Astral runes that must be lit to trace a hidden constellation",
    ],
    difficulties: ["medium", "hard"],
    puzzleTypes: ["logic", "magical"],
  },
];

export const PUZZLE_PRESETS: Preset<PuzzlePreset>[] = PUZZLE_THEMES.map((t) => ({
  label: t.label,
  roll: () => ({
    prompt: randomItem(t.prompts),
    difficulty: randomItem(t.difficulties),
    puzzleType: randomItem(t.puzzleTypes),
  }),
}));
