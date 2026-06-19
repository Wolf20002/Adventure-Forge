import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Save,
  Sparkles,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  useListRaces,
  useListClasses,
  useListBackgrounds,
  useListSkills,
  useListEquipment,
  useListCompendium,
  useCreateCharacter,
  useAddInventoryItem,
  useGenerateBackground,
  getListCharactersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  ABILITY_KEYS,
  ABILITY_ABBR,
  type AbilityKey,
  abilityModifier,
  proficiencyBonus,
  formatModifier,
  computeMaxHp,
  isSpellcaster,
  casterTypeFor,
  spellcastingAbilityFor,
  spellLimitsFor,
  spellSlotsFor,
  SUBCLASS_LEVEL,
} from "@/lib/dnd-rules";
import {
  type BuildState,
  type AbilityBonus,
  racialBonuses,
  emptyBonuses,
  finalScores,
} from "@/components/character-builder/types";
import { AbilityScoresStep } from "@/components/character-builder/ability-scores-step";
import { SpellsStep } from "@/components/character-builder/spells-step";
import {
  useHomebrewPref,
  homebrewSourceParam,
  sourceLabel,
} from "@/lib/use-homebrew-pref";

const ALIGNMENTS = [
  "Lawful Good",
  "Neutral Good",
  "Chaotic Good",
  "Lawful Neutral",
  "True Neutral",
  "Chaotic Neutral",
  "Lawful Evil",
  "Neutral Evil",
  "Chaotic Evil",
];

const GENDERS = ["Male", "Female", "Nonbinary", "Other"];

const initialBuild: BuildState = {
  name: "",
  race: "",
  subrace: null,
  className: "",
  subclass: null,
  background: "",
  alignment: "",
  gender: "",
  level: 1,
  abilityScoreMethod: "standard-array",
  baseScores: {
    strength: 15,
    dexterity: 14,
    constitution: 13,
    intelligence: 12,
    wisdom: 10,
    charisma: 8,
  },
  selectedSkills: [],
  cantrips: [],
  spells: [],
  feats: [],
  selectedEquipment: [],
  backstory: "",
};

export function CharacterCreatorPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [includeHomebrew, setHomebrew] = useHomebrewPref();
  const sourceParam = homebrewSourceParam(includeHomebrew);

  const { data: races } = useListRaces(sourceParam);
  const { data: classes } = useListClasses(sourceParam);
  const { data: backgrounds } = useListBackgrounds(sourceParam);
  const { data: skills } = useListSkills();
  const { data: equipment } = useListEquipment();
  const { data: subraces } = useListCompendium("subraces", sourceParam);
  const { data: subclasses } = useListCompendium("subclasses", sourceParam);

  const createChar = useCreateCharacter();
  const addItem = useAddInventoryItem();
  const generateBackground = useGenerateBackground();

  const [build, setBuild] = useState<BuildState>(initialBuild);
  const [step, setStep] = useState(0);

  const update = (patch: Partial<BuildState>) =>
    setBuild((b) => ({ ...b, ...patch }));

  const selectedRace = races?.find((r) => r.name === build.race);
  const selectedClass = classes?.find((c) => c.name === build.className);
  const selectedBg = backgrounds?.find((b) => b.name === build.background);

  const availableSubraces = useMemo(
    () =>
      (subraces ?? []).filter(
        (s) =>
          typeof s.data?.race === "string" &&
          (s.data.race as string).toLowerCase() === build.race.toLowerCase(),
      ),
    [subraces, build.race],
  );

  const classKey = build.className.trim().toLowerCase();
  const subclassLevel = SUBCLASS_LEVEL[classKey] ?? 3;
  const subclassUnlocked = build.level >= subclassLevel;
  const availableSubclasses = useMemo(
    () =>
      (subclasses ?? []).filter((s) => {
        const parent =
          typeof s.data?.class === "string"
            ? (s.data.class as string).toLowerCase()
            : null;
        const classes = (s.classes ?? []).map((c) => c.toLowerCase());
        return parent === classKey || classes.includes(classKey);
      }),
    [subclasses, classKey],
  );

  const selectedSubraceEntry = availableSubraces.find(
    (s) => s.name === build.subrace,
  );
  const subraceBonuses = (selectedSubraceEntry?.data?.abilityBonuses ??
    []) as AbilityBonus[];

  const bonuses = build.race
    ? racialBonuses(selectedRace?.abilityScoreIncreases, subraceBonuses)
    : emptyBonuses();
  const finals = finalScores(build.baseScores, bonuses);

  const conMod = abilityModifier(finals.constitution);
  const dexMod = abilityModifier(finals.dexterity);
  const profBonus = proficiencyBonus(build.level);
  const previewHp = build.className
    ? computeMaxHp(build.className, build.level, conMod)
    : 0;

  const caster = build.className ? isSpellcaster(build.className) : false;
  const spellAbilityMod = abilityModifier(
    finals[spellcastingAbilityFor(build.className)],
  );
  const spellLimits = caster
    ? spellLimitsFor(build.className, build.level, spellAbilityMod)
    : null;

  // Background-granted skills (auto), class-chosen skills (selected).
  const backgroundSkills = selectedBg?.skillProficiencies ?? [];
  const classSkillOptions = selectedClass?.skillChoices ?? [];
  const classSkillCount = selectedClass?.skillChoiceCount ?? 0;

  const toggleSkill = (name: string) => {
    if (build.selectedSkills.includes(name)) {
      update({ selectedSkills: build.selectedSkills.filter((s) => s !== name) });
    } else if (build.selectedSkills.length < classSkillCount) {
      update({ selectedSkills: [...build.selectedSkills, name] });
    }
  };

  const toggleEquipment = (id: string) => {
    if (build.selectedEquipment.includes(id)) {
      update({
        selectedEquipment: build.selectedEquipment.filter((e) => e !== id),
      });
    } else {
      update({ selectedEquipment: [...build.selectedEquipment, id] });
    }
  };

  // ---- Steps definition ----
  type StepDef = { id: string; title: string; valid: () => boolean };
  const steps: StepDef[] = [
    {
      id: "identity",
      title: "Identity",
      valid: () => !!build.name && !!build.race,
    },
    { id: "class", title: "Class", valid: () => !!build.className },
    { id: "background", title: "Background", valid: () => !!build.background },
    { id: "abilities", title: "Abilities", valid: () => true },
    {
      id: "skills",
      title: "Skills",
      valid: () => build.selectedSkills.length === classSkillCount,
    },
    ...(caster
      ? [
          {
            id: "spells",
            title: "Spells",
            valid: () => {
              if (!spellLimits) return true;
              if (build.cantrips.length !== spellLimits.cantripsKnown)
                return false;
              return spellLimits.preparesSpells
                ? build.spells.length <= (spellLimits.spellsPrepared ?? 0)
                : build.spells.length === (spellLimits.spellsKnown ?? 0);
            },
          } as StepDef,
        ]
      : []),
    { id: "equipment", title: "Equipment", valid: () => true },
    { id: "review", title: "Review", valid: () => true },
  ];

  const currentStep = steps[Math.min(step, steps.length - 1)];
  const canAdvance = currentStep.valid();

  const handleGenerateBackground = () => {
    if (!build.race || !build.className) return;
    const hadName = !!build.name.trim();
    generateBackground.mutate(
      {
        data: {
          race: build.race,
          className: build.className,
          personality: build.background || build.alignment || "",
          tone: build.alignment || "heroic",
          name: build.name.trim() || undefined,
          gender: build.gender || undefined,
        },
      },
      {
        onSuccess: (result) => {
          update({
            backstory: result.backstory,
            ...(hadName ? {} : { name: result.name }),
          });
          toast({ title: "Backstory generated" });
        },
        onError: (err) => {
          const anyErr = err as { data?: { error?: string }; message?: string };
          toast({
            variant: "destructive",
            title: "Could not generate backstory",
            description:
              anyErr?.data?.error ??
              anyErr?.message ??
              "The AI service is unavailable right now. Please try again.",
          });
        },
      },
    );
  };

  const handleSave = async () => {
    if (!build.name || !build.race || !build.className || !build.background) {
      toast({
        variant: "destructive",
        title: "Missing fields",
        description: "Name, Race, Class, and Background are required.",
      });
      return;
    }
    const allSkills = Array.from(
      new Set([...backgroundSkills, ...build.selectedSkills]),
    );
    try {
      const char = await createChar.mutateAsync({
        data: {
          name: build.name,
          race: build.race,
          subrace: build.subrace ?? undefined,
          className: build.className,
          subclass: (subclassUnlocked ? build.subclass : null) ?? undefined,
          background: build.background,
          alignment: build.alignment,
          gender: build.gender || undefined,
          abilityScoreMethod: build.abilityScoreMethod,
          level: build.level,
          strength: finals.strength,
          dexterity: finals.dexterity,
          constitution: finals.constitution,
          intelligence: finals.intelligence,
          wisdom: finals.wisdom,
          charisma: finals.charisma,
          skillProficiencies: allSkills,
          savingThrowProficiencies: selectedClass?.savingThrowProficiencies ?? [],
          feats: build.feats,
          cantrips: caster ? build.cantrips : [],
          spells: caster ? build.spells : [],
          backstory: build.backstory,
        },
      });

      const chosen = (equipment ?? []).filter((e) =>
        build.selectedEquipment.includes(e.id),
      );
      const equippedTypes = new Set<string>();
      for (const eq of chosen) {
        let equip = false;
        if (
          (eq.itemType === "armor" ||
            eq.itemType === "shield" ||
            eq.itemType === "weapon") &&
          !equippedTypes.has(eq.itemType)
        ) {
          equip = true;
          equippedTypes.add(eq.itemType);
        }
        await addItem.mutateAsync({
          characterId: char.id,
          data: {
            name: eq.name,
            itemType: eq.itemType,
            quantity: 1,
            equipped: equip,
            description: eq.description ?? undefined,
            weight: eq.weight ?? undefined,
            armorClass: eq.armorClass ?? undefined,
            armorClassBonus: eq.armorClassBonus ?? undefined,
            maxDexBonus: eq.maxDexBonus ?? undefined,
            damage: eq.damage ?? undefined,
            damageType: eq.damageType ?? undefined,
            properties: eq.properties ?? [],
          },
        });
      }

      queryClient.invalidateQueries({ queryKey: getListCharactersQueryKey() });
      toast({
        title: "Character Created",
        description: `${char.name} is ready for adventure.`,
      });
      setLocation(`/characters/${char.id}`);
    } catch (err) {
      const anyErr = err as { data?: { error?: string }; message?: string };
      toast({
        variant: "destructive",
        title: "Could not create character",
        description: anyErr?.data?.error ?? anyErr?.message ?? "Unknown error.",
      });
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500 pb-32">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setLocation("/characters")}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-3xl font-bold font-serif text-foreground flex-1">
          Create a Character
        </h1>
        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <Switch
            checked={includeHomebrew}
            onCheckedChange={setHomebrew}
            aria-label="Include homebrew content"
          />
          Include homebrew
        </label>
      </div>

      {/* Stepper header */}
      <div className="flex flex-wrap gap-1.5">
        {steps.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(i)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm transition-colors ${
              i === step
                ? "bg-primary text-primary-foreground"
                : i < step
                  ? "bg-primary/10 text-primary"
                  : "bg-muted text-muted-foreground"
            }`}
          >
            <span className="font-mono text-xs">
              {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </span>
            {s.title}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm min-h-[420px]">
            <h2 className="text-xl font-serif font-semibold border-b border-border pb-2 mb-6">
              {currentStep.title}
            </h2>

            {currentStep.id === "identity" && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label>Character Name</Label>
                  <Input
                    value={build.name}
                    onChange={(e) => update({ name: e.target.value })}
                    placeholder="e.g. Arannis"
                    className="text-lg"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Race</Label>
                    <Select
                      value={build.race}
                      onValueChange={(v) => update({ race: v, subrace: null })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Race" />
                      </SelectTrigger>
                      <SelectContent>
                        {races?.map((r) => (
                          <SelectItem key={r.id} value={r.name}>
                            <span className="flex items-center gap-2">
                              {r.name}
                              {sourceLabel(r.source) && (
                                <span className="text-xs text-muted-foreground">
                                  {sourceLabel(r.source)}
                                </span>
                              )}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {selectedRace?.description && (
                      <p className="text-xs text-muted-foreground line-clamp-3">
                        {selectedRace.description}
                      </p>
                    )}
                  </div>
                  {availableSubraces.length > 0 && (
                    <div className="space-y-2">
                      <Label>Subrace</Label>
                      <Select
                        value={build.subrace ?? ""}
                        onValueChange={(v) => update({ subrace: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select Subrace" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableSubraces.map((s) => (
                            <SelectItem key={s.id} value={s.name}>
                              <span className="flex items-center gap-2">
                                {s.name}
                                {sourceLabel(s.source) && (
                                  <span className="text-xs text-muted-foreground">
                                    {sourceLabel(s.source)}
                                  </span>
                                )}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>Gender</Label>
                    <Select
                      value={build.gender}
                      onValueChange={(v) => update({ gender: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Gender" />
                      </SelectTrigger>
                      <SelectContent>
                        {GENDERS.map((g) => (
                          <SelectItem key={g} value={g}>
                            {g}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Alignment</Label>
                    <Select
                      value={build.alignment}
                      onValueChange={(v) => update({ alignment: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Alignment" />
                      </SelectTrigger>
                      <SelectContent>
                        {ALIGNMENTS.map((a) => (
                          <SelectItem key={a} value={a}>
                            {a}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {currentStep.id === "class" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Class</Label>
                    <Select
                      value={build.className}
                      onValueChange={(v) =>
                        update({
                          className: v,
                          subclass: null,
                          cantrips: [],
                          spells: [],
                          selectedSkills: [],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Class" />
                      </SelectTrigger>
                      <SelectContent>
                        {classes?.map((c) => (
                          <SelectItem key={c.id} value={c.name}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {selectedClass?.description && (
                      <p className="text-xs text-muted-foreground line-clamp-3">
                        {selectedClass.description}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Level</Label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={build.level}
                      onChange={(e) =>
                        update({
                          level: Math.max(
                            1,
                            Math.min(20, parseInt(e.target.value) || 1),
                          ),
                        })
                      }
                    />
                  </div>
                </div>
                {build.className && (
                  <div className="space-y-2">
                    <Label>Subclass</Label>
                    {subclassUnlocked ? (
                      <Select
                        value={build.subclass ?? ""}
                        onValueChange={(v) => update({ subclass: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select Subclass" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableSubclasses.map((s) => (
                            <SelectItem key={s.id} value={s.name}>
                              <span className="flex items-center gap-2">
                                {s.name}
                                {sourceLabel(s.source) && (
                                  <span className="text-xs text-muted-foreground">
                                    {sourceLabel(s.source)}
                                  </span>
                                )}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {selectedClass?.name} chooses a subclass at level{" "}
                        {subclassLevel}.
                      </p>
                    )}
                  </div>
                )}
                {caster && (
                  <div className="rounded-lg bg-muted/50 p-3 text-sm">
                    <span className="font-medium capitalize">
                      {casterTypeFor(build.className)} caster
                    </span>
                    {spellLimits && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {spellLimits.cantripsKnown} cantrips ·{" "}
                        {spellLimits.preparesSpells
                          ? `${spellLimits.spellsPrepared} prepared`
                          : `${spellLimits.spellsKnown} known`}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {currentStep.id === "background" && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label>Background</Label>
                  <Select
                    value={build.background}
                    onValueChange={(v) => update({ background: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Background" />
                    </SelectTrigger>
                    <SelectContent>
                      {backgrounds?.map((b) => (
                        <SelectItem key={b.id} value={b.name}>
                          <span className="flex items-center gap-2">
                            {b.name}
                            {sourceLabel(b.source) && (
                              <span className="text-xs text-muted-foreground">
                                {sourceLabel(b.source)}
                              </span>
                            )}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedBg?.skillProficiencies &&
                    selectedBg.skillProficiencies.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Grants skill proficiencies:{" "}
                        {selectedBg.skillProficiencies.join(", ")}.
                      </p>
                    )}
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Backstory</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={
                        generateBackground.isPending ||
                        !build.race ||
                        !build.className
                      }
                      onClick={handleGenerateBackground}
                    >
                      {generateBackground.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      Generate
                    </Button>
                  </div>
                  <Textarea
                    value={build.backstory}
                    onChange={(e) => update({ backstory: e.target.value })}
                    placeholder="Where did your hero come from?"
                    className="min-h-[150px]"
                  />
                </div>
              </div>
            )}

            {currentStep.id === "abilities" && (
              <AbilityScoresStep
                method={build.abilityScoreMethod}
                baseScores={build.baseScores}
                bonuses={bonuses}
                onMethodChange={(m) => update({ abilityScoreMethod: m })}
                onScoresChange={(s) => update({ baseScores: s })}
              />
            )}

            {currentStep.id === "skills" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {selectedClass
                    ? `Choose ${classSkillCount} skill${classSkillCount === 1 ? "" : "s"} from your class list. Background skills are granted automatically.`
                    : "Select a class first."}
                </p>
                <div className="text-sm">
                  Selected:{" "}
                  <Badge
                    variant={
                      build.selectedSkills.length > classSkillCount
                        ? "destructive"
                        : "secondary"
                    }
                  >
                    {build.selectedSkills.length} / {classSkillCount}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {skills?.map((skill) => {
                    const fromBg = backgroundSkills.includes(skill.name);
                    const inClassList = classSkillOptions.includes(skill.name);
                    const checked =
                      fromBg || build.selectedSkills.includes(skill.name);
                    const atLimit =
                      !checked &&
                      build.selectedSkills.length >= classSkillCount;
                    const disabled = fromBg || !inClassList || atLimit;
                    return (
                      <label
                        key={skill.id}
                        className={`flex items-center gap-2 p-2 rounded-md border transition-colors ${
                          checked
                            ? "border-primary bg-primary/5"
                            : disabled
                              ? "border-border opacity-50"
                              : "border-border hover:border-primary/40 cursor-pointer"
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          disabled={disabled}
                          onCheckedChange={() => toggleSkill(skill.name)}
                        />
                        <span className="text-sm flex-1">
                          {skill.name}
                          <span className="text-xs text-muted-foreground ml-1">
                            ({skill.ability.slice(0, 3).toUpperCase()})
                          </span>
                        </span>
                        {fromBg && (
                          <span className="text-xs text-primary">background</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {currentStep.id === "spells" && spellLimits && (
              <SpellsStep
                className={build.className}
                limits={spellLimits}
                cantrips={build.cantrips}
                spells={build.spells}
                onCantripsChange={(c) => update({ cantrips: c })}
                onSpellsChange={(s) => update({ spells: s })}
                source={sourceParam}
              />
            )}

            {currentStep.id === "equipment" && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Select your starting gear. The first armor, shield, and weapon
                  you choose are equipped automatically.
                </p>
                {(
                  ["weapon", "armor", "shield", "gear", "consumable"] as const
                ).map((type) => {
                  const group =
                    equipment?.filter((e) => e.itemType === type) ?? [];
                  if (group.length === 0) return null;
                  const labels: Record<string, string> = {
                    weapon: "Weapons",
                    armor: "Armor",
                    shield: "Shields",
                    gear: "Gear",
                    consumable: "Consumables",
                  };
                  return (
                    <div key={type} className="space-y-2">
                      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                        {labels[type]}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {group.map((eq) => {
                          const checked = build.selectedEquipment.includes(
                            eq.id,
                          );
                          return (
                            <label
                              key={eq.id}
                              className={`flex items-start gap-2 p-2 rounded-md border transition-colors cursor-pointer ${
                                checked
                                  ? "border-primary bg-primary/5"
                                  : "border-border hover:border-primary/40"
                              }`}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => toggleEquipment(eq.id)}
                                className="mt-0.5"
                              />
                              <span className="flex-1 min-w-0">
                                <span className="text-sm font-medium leading-tight block">
                                  {eq.name}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {eq.damage
                                    ? `${eq.damage} ${eq.damageType ?? ""}`
                                    : eq.armorClass
                                      ? `AC ${eq.armorClass}`
                                      : eq.armorClassBonus
                                        ? `+${eq.armorClassBonus} AC`
                                        : eq.cost}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {currentStep.id === "review" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <ReviewRow label="Name" value={build.name} />
                  <ReviewRow
                    label="Race"
                    value={`${build.race}${build.subrace ? ` (${build.subrace})` : ""}`}
                  />
                  <ReviewRow
                    label="Class"
                    value={`${build.className}${
                      build.subclass && subclassUnlocked
                        ? ` (${build.subclass})`
                        : ""
                    } · Lvl ${build.level}`}
                  />
                  <ReviewRow label="Background" value={build.background} />
                  <ReviewRow
                    label="Alignment"
                    value={build.alignment || "Unaligned"}
                  />
                  <ReviewRow
                    label="Skills"
                    value={
                      [...backgroundSkills, ...build.selectedSkills].join(", ") ||
                      "None"
                    }
                  />
                  {caster && (
                    <>
                      <ReviewRow
                        label="Cantrips"
                        value={build.cantrips.join(", ") || "None"}
                      />
                      <ReviewRow
                        label="Spells"
                        value={build.spells.join(", ") || "None"}
                      />
                    </>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Your build is validated against SRD rules when you create the
                  character.
                </p>
              </div>
            )}
          </div>

          {/* Nav buttons */}
          <div className="flex items-center justify-between mt-4">
            <Button
              variant="outline"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="gap-2"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            {step < steps.length - 1 ? (
              <Button
                onClick={() => setStep((s) => s + 1)}
                disabled={!canAdvance}
                className="gap-2"
              >
                Next <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                onClick={handleSave}
                disabled={createChar.isPending}
                className="gap-2"
              >
                <Save className="w-4 h-4" />
                {createChar.isPending ? "Saving..." : "Create Character"}
              </Button>
            )}
          </div>
        </div>

        {/* Live preview */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4 sticky top-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">
              Live Preview
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <PreviewStat label="HP" value={previewHp || "-"} />
              <PreviewStat label="AC" value={10 + dexMod} />
              <PreviewStat label="Prof" value={`+${profBonus}`} />
              <PreviewStat label="Init" value={formatModifier(dexMod)} />
              <PreviewStat
                label="Speed"
                value={selectedRace?.speed ?? 30}
              />
              <PreviewStat
                label="Pass. Per"
                value={10 + abilityModifier(finals.wisdom)}
              />
            </div>
            <div className="space-y-1.5">
              {ABILITY_KEYS.map((key) => {
                const mod = abilityModifier(finals[key]);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-muted-foreground">
                      {ABILITY_ABBR[key]}
                    </span>
                    <span className="font-mono">
                      {finals[key]}{" "}
                      <span className="text-muted-foreground">
                        ({formatModifier(mod)})
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            {caster && spellLimits && (
              <div className="border-t border-border pt-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Spell DC</span>
                  <span className="font-mono">
                    {8 + profBonus + spellAbilityMod}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Slots</span>
                  <span className="font-mono">
                    {spellSlotsFor(build.className, build.level)
                      .map((s) => `L${s.level}:${s.total}`)
                      .join(" ") || "-"}
                  </span>
                </div>
              </div>
            )}
            {build.selectedSkills.length > classSkillCount && (
              <div className="flex items-start gap-2 text-xs text-destructive">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5" />
                Too many class skills selected.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground uppercase tracking-wider">
        {label}
      </div>
      <div className="font-medium">{value || "-"}</div>
    </div>
  );
}

function PreviewStat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="bg-background border border-border rounded-lg p-2">
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
        {label}
      </div>
      <div className="font-mono font-bold text-lg">{value}</div>
    </div>
  );
}
