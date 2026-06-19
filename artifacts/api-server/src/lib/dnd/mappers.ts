import type {
  CharacterRow,
  InventoryItemRow,
  InitiativeEntryRow,
  ChatMessage as ChatMessageRow,
  SessionMember as SessionMemberRow,
  GameMapRow,
  MapTokenRow,
  NpcRow,
  SessionRecapRow,
  AdventureHookRow,
  SettlementRow,
  LibraryEncounterRow,
  TreasureHoardRow,
  TrapRow,
  RandomTableRow,
  QuestRow,
  PuzzleRow,
} from "@workspace/db";
import { computeDerived, type EquippedItem } from "./rules";
import { attachStatBlocks, normalizeLoot } from "./statblocks";

export function toApiInventoryItem(row: InventoryItemRow) {
  return {
    id: row.id,
    characterId: row.characterId,
    name: row.name,
    itemType: row.itemType as
      | "weapon"
      | "armor"
      | "shield"
      | "gear"
      | "consumable"
      | "treasure",
    quantity: row.quantity,
    equipped: row.equipped,
    description: row.description,
    weight: row.weight ?? undefined,
    armorClass: row.armorClass,
    armorClassBonus: row.armorClassBonus,
    maxDexBonus: row.maxDexBonus,
    damage: row.damage,
    damageType: row.damageType,
    properties: row.properties ?? [],
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiCharacter(
  row: CharacterRow,
  items: InventoryItemRow[],
  ownerName?: string | null,
) {
  const equipped: EquippedItem[] = items.map((i) => ({
    name: i.name,
    itemType: i.itemType,
    equipped: i.equipped,
    armorClass: i.armorClass,
    armorClassBonus: i.armorClassBonus,
    maxDexBonus: i.maxDexBonus,
    damage: i.damage,
    damageType: i.damageType,
    properties: i.properties ?? [],
  }));

  const derived = computeDerived(
    {
      strength: row.strength,
      dexterity: row.dexterity,
      constitution: row.constitution,
      intelligence: row.intelligence,
      wisdom: row.wisdom,
      charisma: row.charisma,
    },
    row.level,
    row.skillProficiencies ?? [],
    row.savingThrowProficiencies ?? [],
    equipped,
    row.className,
  );

  return {
    id: row.id,
    userId: row.userId,
    ownerName: ownerName ?? null,
    sessionId: row.sessionId,
    name: row.name,
    race: row.race,
    subrace: row.subrace,
    className: row.className,
    subclass: row.subclass,
    background: row.background,
    alignment: row.alignment,
    gender: row.gender,
    abilityScoreMethod: row.abilityScoreMethod,
    level: row.level,
    strength: row.strength,
    dexterity: row.dexterity,
    constitution: row.constitution,
    intelligence: row.intelligence,
    wisdom: row.wisdom,
    charisma: row.charisma,
    maxHp: row.maxHp,
    currentHp: row.currentHp,
    tempHp: row.tempHp,
    speed: row.speed,
    skillProficiencies: row.skillProficiencies ?? [],
    savingThrowProficiencies: row.savingThrowProficiencies ?? [],
    feats: row.feats ?? [],
    cantrips: row.cantrips ?? [],
    spells: row.spells ?? [],
    backstory: row.backstory,
    portraitUrl: row.portraitUrl,
    derived,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
  };
}

export function toApiMessage(row: ChatMessageRow) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    userId: row.userId,
    authorName: row.authorName,
    content: row.content,
    kind: row.kind as "text" | "roll" | "system",
    roll: row.roll ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiMember(
  row: SessionMemberRow,
  displayName: string,
  characterName: string | null,
) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    userId: row.userId,
    displayName,
    role: row.role as "dm" | "player",
    characterId: row.characterId,
    characterName,
    joinedAt: row.joinedAt.toISOString(),
  };
}

export function toApiInitiative(row: InitiativeEntryRow) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    name: row.name,
    initiative: row.initiative,
    characterId: row.characterId,
    currentHp: row.currentHp,
    maxHp: row.maxHp,
    armorClass: row.armorClass,
    isActive: row.isActive,
    isEnemy: row.isEnemy,
    sortOrder: row.sortOrder,
    conditions: row.conditions ?? [],
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiToken(row: MapTokenRow) {
  return {
    id: row.id,
    mapId: row.mapId,
    sessionId: row.sessionId,
    characterId: row.characterId,
    name: row.name,
    imageUrl: row.imageUrl,
    color: row.color,
    x: row.x,
    y: row.y,
    size: row.size,
    currentHp: row.currentHp,
    maxHp: row.maxHp,
    conditions: row.conditions ?? [],
    hiddenFromPlayers: row.hiddenFromPlayers,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiNpc(row: NpcRow) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    name: row.name,
    race: row.race,
    role: row.role,
    challengeRating: row.challengeRating,
    abilityScores: row.abilityScores,
    inventory: row.inventory ?? [],
    personality: row.personality,
    background: row.background,
    wares: row.wares ?? [],
    services: row.services ?? [],
    disposition: row.disposition,
    source: row.source as "manual" | "chat" | "homebrew",
    locationKeyword: row.locationKeyword,
    portraitUrl: row.portraitUrl ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiRecap(row: SessionRecapRow) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    title: row.title,
    content: row.content,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiHook(row: AdventureHookRow) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    title: row.title,
    premise: row.premise,
    keyNpcs: row.keyNpcs ?? [],
    consequence: row.consequence,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiSettlement(row: SettlementRow) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    name: row.name,
    size: row.size,
    statistics: row.statistics,
    npcs: row.npcs ?? [],
    locations: row.locations ?? [],
    hooks: row.hooks ?? [],
    mapId: row.mapId ?? null,
    mapPreviewUrl: row.mapPreviewUrl ?? null,
    townImageUrl: row.townImageUrl ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiEncounter(row: LibraryEncounterRow) {
  return {
    id: row.id,
    name: row.name,
    // Stat blocks aren't stored; re-derive them from the SRD compendium on view.
    monsters: attachStatBlocks(row.monsters ?? []),
    tactics: row.tactics,
    flavor: row.flavor,
    xpReward: row.xpReward,
    loot: normalizeLoot(row.loot),
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiTreasure(row: TreasureHoardRow) {
  return {
    id: row.id,
    name: row.name,
    tier: row.tier,
    coins: row.coins,
    gems: row.gems ?? [],
    artObjects: row.artObjects ?? [],
    magicItems: row.magicItems ?? [],
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiTrap(row: TrapRow) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    severity: row.severity,
    trigger: row.trigger,
    effect: row.effect,
    saveDcOrAttack: row.saveDcOrAttack,
    damage: row.damage,
    detection: row.detection,
    countermeasures: row.countermeasures,
    scaling: row.scaling,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiTable(row: RandomTableRow) {
  return {
    id: row.id,
    name: row.name,
    tableType: row.tableType,
    region: row.region,
    dieSize: row.dieSize,
    entries: row.entries ?? [],
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiQuest(row: QuestRow) {
  return {
    id: row.id,
    title: row.title,
    hook: row.hook,
    antagonist: row.antagonist,
    stages: row.stages ?? [],
    rewards: row.rewards ?? [],
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiPuzzle(row: PuzzleRow) {
  return {
    id: row.id,
    name: row.name,
    puzzleType: row.puzzleType,
    difficulty: row.difficulty,
    theme: row.theme,
    setup: row.setup,
    solution: row.solution,
    hints: row.hints ?? [],
    skillChecks: row.skillChecks ?? [],
    successOutcome: row.successOutcome,
    failureConsequence: row.failureConsequence,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toApiMap(row: GameMapRow, tokens: MapTokenRow[], isDm = true) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    name: row.name,
    backgroundUrl: row.backgroundUrl,
    gridType: row.gridType as "square" | "hex",
    gridSize: row.gridSize,
    gridVisible: row.gridVisible,
    width: row.width,
    height: row.height,
    drawings: row.drawings ?? [],
    // DM-only annotation layer: never expose to non-DM clients.
    annotations: isDm ? row.annotations ?? [] : [],
    fog: row.fog ?? { reveals: [] },
    fogEnabled: row.fogEnabled,
    // DM-only loot caches: never expose to non-DM clients.
    lootCaches: isDm ? row.lootCaches ?? [] : [],
    isActive: row.isActive,
    tokens: tokens.map(toApiToken),
    createdAt: row.createdAt.toISOString(),
  };
}
