import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Minus, Plus } from "lucide-react";
import {
  ABILITY_KEYS,
  ABILITY_LABELS,
  ABILITY_ABBR,
  type AbilityKey,
  type AbilityScoreMethod,
  abilityModifier,
  formatModifier,
  STANDARD_ARRAY,
  POINT_BUY_MIN,
  POINT_BUY_MAX,
  POINT_BUY_BUDGET,
  pointBuyCost,
  pointBuyRemaining,
} from "@/lib/dnd-rules";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const METHODS: { value: AbilityScoreMethod; label: string; hint: string }[] = [
  {
    value: "standard-array",
    label: "Standard Array",
    hint: "Assign 15, 14, 13, 12, 10, 8.",
  },
  {
    value: "point-buy",
    label: "Point Buy",
    hint: "Spend 27 points (scores 8-15).",
  },
  { value: "manual", label: "Manual", hint: "Enter any scores 1-20." },
];

type Props = {
  method: AbilityScoreMethod;
  baseScores: Record<AbilityKey, number>;
  bonuses: Record<AbilityKey, number>;
  onMethodChange: (m: AbilityScoreMethod) => void;
  onScoresChange: (scores: Record<AbilityKey, number>) => void;
};

export function AbilityScoresStep({
  method,
  baseScores,
  bonuses,
  onMethodChange,
  onScoresChange,
}: Props) {
  const remaining = pointBuyRemaining(ABILITY_KEYS.map((k) => baseScores[k]));

  const setScore = (key: AbilityKey, value: number) => {
    onScoresChange({ ...baseScores, [key]: value });
  };

  const handleMethodChange = (m: AbilityScoreMethod) => {
    if (m === "standard-array") {
      onScoresChange({
        strength: 15,
        dexterity: 14,
        constitution: 13,
        intelligence: 12,
        wisdom: 10,
        charisma: 8,
      });
    } else if (m === "point-buy") {
      onScoresChange({
        strength: 8,
        dexterity: 8,
        constitution: 8,
        intelligence: 8,
        wisdom: 8,
        charisma: 8,
      });
    }
    onMethodChange(m);
  };

  // For standard array: which value is assigned to each ability.
  const usedCounts: Record<number, number> = {};
  for (const k of ABILITY_KEYS) {
    const v = baseScores[k];
    usedCounts[v] = (usedCounts[v] ?? 0) + 1;
  }
  const arrayCounts: Record<number, number> = {};
  for (const v of STANDARD_ARRAY) arrayCounts[v] = (arrayCounts[v] ?? 0) + 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {METHODS.map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => handleMethodChange(m.value)}
            className={`flex-1 min-w-[140px] text-left rounded-lg border p-3 transition-colors ${
              method === m.value
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/40"
            }`}
          >
            <div className="font-semibold text-sm">{m.label}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{m.hint}</div>
          </button>
        ))}
      </div>

      {method === "point-buy" && (
        <div
          className={`text-sm font-medium ${
            remaining < 0 ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          Points remaining:{" "}
          <span className="font-mono font-bold">{remaining}</span> /{" "}
          {POINT_BUY_BUDGET}
        </div>
      )}

      <div className="space-y-3">
        {ABILITY_KEYS.map((key) => {
          const base = baseScores[key];
          const bonus = bonuses[key];
          const final = base + bonus;
          const mod = abilityModifier(final);
          return (
            <div
              key={key}
              className="flex items-center gap-3 bg-background border border-border rounded-lg p-2.5"
            >
              <div className="w-12 text-center font-bold text-muted-foreground text-sm">
                {ABILITY_ABBR[key]}
              </div>
              <div className="flex-1 text-sm">{ABILITY_LABELS[key]}</div>

              {method === "manual" && (
                <Input
                  type="number"
                  value={base}
                  onChange={(e) =>
                    setScore(key, parseInt(e.target.value) || 0)
                  }
                  className="w-20 text-center font-mono"
                />
              )}

              {method === "point-buy" && (
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={base <= POINT_BUY_MIN}
                    onClick={() => setScore(key, base - 1)}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </Button>
                  <div className="w-10 text-center font-mono font-bold">
                    {base}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={
                      base >= POINT_BUY_MAX ||
                      remaining - (pointBuyCost(base + 1) - pointBuyCost(base)) <
                        0
                    }
                    onClick={() => setScore(key, base + 1)}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}

              {method === "standard-array" && (
                <Select
                  value={String(base)}
                  onValueChange={(v) => setScore(key, parseInt(v))}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from(new Set(STANDARD_ARRAY)).map((v) => {
                      const available =
                        (arrayCounts[v] ?? 0) - (usedCounts[v] ?? 0) > 0 ||
                        base === v;
                      return (
                        <SelectItem
                          key={v}
                          value={String(v)}
                          disabled={!available}
                        >
                          {v}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              )}

              <div className="flex items-center gap-2 w-28 justify-end">
                {bonus !== 0 && (
                  <span className="text-xs text-primary font-medium">
                    {bonus > 0 ? `+${bonus}` : bonus}
                  </span>
                )}
                <div className="w-10 text-center font-mono font-bold">
                  {final}
                </div>
                <div className="w-10 h-9 bg-muted rounded-md flex items-center justify-center font-bold font-mono border border-border">
                  {formatModifier(mod)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Racial and subrace bonuses are applied automatically (shown in the
        primary color). Final scores are what your character sheet uses.
      </p>
    </div>
  );
}
