import { useEffect, useMemo, useState } from "react";
import { useListCompendium } from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ArrowUp } from "lucide-react";
import {
  ABILITY_KEYS,
  ABILITY_LABELS,
  type AbilityKey,
  abilityModifier,
  proficiencyBonus,
  computeMaxHp,
  asiLevels,
  isSpellcaster,
  spellcastingAbilityFor,
  spellLimitsFor,
  SUBCLASS_LEVEL,
} from "@/lib/dnd-rules";
import { SpellsStep } from "./spells-step";
import { Switch } from "@/components/ui/switch";
import {
  useHomebrewPref,
  homebrewSourceParam,
  sourceLabel,
} from "@/lib/use-homebrew-pref";

export type LevelUpChar = {
  className: string;
  subclass: string | null;
  level: number;
  maxHp: number;
  currentHp: number;
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
  feats: string[];
  cantrips: string[];
  spells: string[];
};

export type LevelUpPatch = {
  level: number;
  maxHp: number;
  currentHp: number;
  strength?: number;
  dexterity?: number;
  constitution?: number;
  intelligence?: number;
  wisdom?: number;
  charisma?: number;
  subclass?: string;
  feats?: string[];
  cantrips?: string[];
  spells?: string[];
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  char: LevelUpChar;
  isPending: boolean;
  onApply: (patch: LevelUpPatch) => void;
};

export function LevelUpDialog({
  open,
  onOpenChange,
  char,
  isPending,
  onApply,
}: Props) {
  const newLevel = Math.min(20, char.level + 1);
  const classKey = char.className.trim().toLowerCase();

  const scores: Record<AbilityKey, number> = {
    strength: char.strength,
    dexterity: char.dexterity,
    constitution: char.constitution,
    intelligence: char.intelligence,
    wisdom: char.wisdom,
    charisma: char.charisma,
  };
  const isAsiLevel = asiLevels(char.className).includes(newLevel);
  const subclassLevel = SUBCLASS_LEVEL[classKey] ?? 3;
  const needsSubclass = !char.subclass && newLevel >= subclassLevel;

  const caster = isSpellcaster(char.className);
  const ability = spellcastingAbilityFor(char.className);

  const [asiMode, setAsiMode] = useState<"asi" | "feat">("asi");
  const [asiOne, setAsiOne] = useState<AbilityKey>("strength");
  const [asiTwo, setAsiTwo] = useState<AbilityKey>("constitution");
  const [feat, setFeat] = useState<string>("");
  const [subclass, setSubclass] = useState<string>("");
  const [cantrips, setCantrips] = useState<string[]>(char.cantrips);
  const [spells, setSpells] = useState<string[]>(char.spells);

  // Reset transient selections whenever the dialog (re)opens so repeated
  // level-ups never submit stale choices from a previous run.
  useEffect(() => {
    if (open) {
      setAsiMode("asi");
      setAsiOne("strength");
      setAsiTwo("constitution");
      setFeat("");
      setSubclass("");
      setCantrips(char.cantrips);
      setSpells(char.spells);
    }
  }, [open, char.cantrips, char.spells]);

  // Apply the pending ASI to a working copy so HP and the spell ability mod
  // reflect post-ASI scores (a CON bump applies retroactively to all levels).
  const projectedScores: Record<AbilityKey, number> = { ...scores };
  if (isAsiLevel && asiMode === "asi") {
    projectedScores[asiOne] = Math.min(20, projectedScores[asiOne] + 1);
    projectedScores[asiTwo] = Math.min(20, projectedScores[asiTwo] + 1);
  }
  const newMaxHp = computeMaxHp(
    char.className,
    newLevel,
    abilityModifier(projectedScores.constitution),
  );
  const hpGain = Math.max(0, newMaxHp - char.maxHp);

  const newLimits = caster
    ? spellLimitsFor(
        char.className,
        newLevel,
        abilityModifier(projectedScores[ability]),
      )
    : null;

  const [includeHomebrew, setHomebrew] = useHomebrewPref();
  const sourceParam = homebrewSourceParam(includeHomebrew);
  const { data: subclassEntries } = useListCompendium("subclasses", sourceParam);
  const { data: featEntries } = useListCompendium("feats", sourceParam);

  const availableSubclasses = useMemo(
    () =>
      (subclassEntries ?? []).filter((s) => {
        const parent =
          typeof s.data?.class === "string"
            ? (s.data.class as string).toLowerCase()
            : null;
        const classes = (s.classes ?? []).map((c) => c.toLowerCase());
        return parent === classKey || classes.includes(classKey);
      }),
    [subclassEntries, classKey],
  );

  const handleApply = () => {
    // The server recomputes maxHp/currentHp authoritatively on level-up; these
    // values mirror that calculation for an optimistic UI update.
    const patch: LevelUpPatch = {
      level: newLevel,
      maxHp: newMaxHp,
      currentHp: char.currentHp + hpGain,
    };
    if (isAsiLevel) {
      if (asiMode === "asi") {
        for (const key of ABILITY_KEYS) patch[key] = projectedScores[key];
      } else if (feat) {
        patch.feats = Array.from(new Set([...char.feats, feat]));
      }
    }
    if (needsSubclass && subclass) patch.subclass = subclass;
    if (caster) {
      patch.cantrips = cantrips;
      patch.spells = spells;
    }
    onApply(patch);
  };

  // Casters must satisfy the new level's exact cantrips-known (and exact
  // spells-known for fixed-known casters; prepared casters stay within limit).
  const spellsSatisfied =
    !caster || !newLimits
      ? true
      : cantrips.length === newLimits.cantripsKnown &&
        (newLimits.preparesSpells
          ? spells.length <= (newLimits.spellsPrepared ?? 0)
          : spells.length === (newLimits.spellsKnown ?? 0));

  const canApply =
    (!needsSubclass || !!subclass) &&
    (!isAsiLevel || asiMode === "asi" || !!feat) &&
    spellsSatisfied;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowUp className="w-5 h-5 text-primary" />
            Level Up to {newLevel}
          </DialogTitle>
          <DialogDescription>
            {char.className} advancing from level {char.level} to {newLevel}.
          </DialogDescription>
          <label className="flex items-center gap-2 pt-1 text-sm text-muted-foreground cursor-pointer">
            <Switch
              checked={includeHomebrew}
              onCheckedChange={setHomebrew}
              aria-label="Include homebrew content"
            />
            Include homebrew
          </label>
        </DialogHeader>

        <div className="space-y-6 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">
                Hit Points
              </div>
              <div className="font-mono font-bold text-lg">
                +{hpGain}{" "}
                <span className="text-sm text-muted-foreground">
                  ({char.maxHp} → {newMaxHp})
                </span>
              </div>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">
                Proficiency Bonus
              </div>
              <div className="font-mono font-bold text-lg">
                +{proficiencyBonus(char.level)} → +{proficiencyBonus(newLevel)}
              </div>
            </div>
          </div>

          {needsSubclass && (
            <div className="space-y-2">
              <Label>Choose Subclass</Label>
              <Select value={subclass} onValueChange={setSubclass}>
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
            </div>
          )}

          {isAsiLevel && (
            <div className="space-y-3">
              <Label>Ability Score Improvement</Label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAsiMode("asi")}
                  className={`flex-1 rounded-lg border p-2 text-sm transition-colors ${
                    asiMode === "asi"
                      ? "border-primary bg-primary/5"
                      : "border-border"
                  }`}
                >
                  +1 to two abilities
                </button>
                <button
                  type="button"
                  onClick={() => setAsiMode("feat")}
                  className={`flex-1 rounded-lg border p-2 text-sm transition-colors ${
                    asiMode === "feat"
                      ? "border-primary bg-primary/5"
                      : "border-border"
                  }`}
                >
                  Take a feat
                </button>
              </div>
              {asiMode === "asi" ? (
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    value={asiOne}
                    onValueChange={(v) => setAsiOne(v as AbilityKey)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ABILITY_KEYS.map((k) => (
                        <SelectItem key={k} value={k}>
                          {ABILITY_LABELS[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={asiTwo}
                    onValueChange={(v) => setAsiTwo(v as AbilityKey)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ABILITY_KEYS.map((k) => (
                        <SelectItem key={k} value={k}>
                          {ABILITY_LABELS[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <Select value={feat} onValueChange={setFeat}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a feat" />
                  </SelectTrigger>
                  <SelectContent>
                    {(featEntries ?? []).map((f) => (
                      <SelectItem key={f.id} value={f.name}>
                        <span className="flex items-center gap-2">
                          {f.name}
                          {sourceLabel(f.source) && (
                            <span className="text-xs text-muted-foreground">
                              {sourceLabel(f.source)}
                            </span>
                          )}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {caster && newLimits && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label>Spells</Label>
                <Badge variant="secondary">
                  cantrips {cantrips.length}/{newLimits.cantripsKnown} ·{" "}
                  {newLimits.preparesSpells
                    ? `prepared ${spells.length}/${newLimits.spellsPrepared ?? 0}`
                    : `known ${spells.length}/${newLimits.spellsKnown ?? 0}`}
                </Badge>
              </div>
              <SpellsStep
                className={char.className}
                limits={newLimits}
                cantrips={cantrips}
                spells={spells}
                onCantripsChange={setCantrips}
                onSpellsChange={setSpells}
                source={sourceParam}
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleApply} disabled={!canApply || isPending}>
            {isPending ? "Applying..." : `Confirm Level ${newLevel}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
