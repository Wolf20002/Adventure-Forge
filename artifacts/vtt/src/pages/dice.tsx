import { useState } from "react";
import { Minus, Plus, RotateCcw, Dices } from "lucide-react";
import { D20Icon } from "@/components/icons/d20-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DiceTray3D } from "@/components/dice/dice-tray-3d";
import { DICE_SKINS } from "@/components/dice/dice-skins";
import { useDiceSkin } from "@/components/dice/use-dice-skin";
import {
  DIE_SIDES,
  dieLabel,
  computeRoll,
  totalDieCount,
  type RollOutcome,
} from "@/lib/dice";

type Counts = Partial<Record<number, number>>;

export function DicePage() {
  const [counts, setCounts] = useState<Counts>({ 20: 1 });
  const [modifier, setModifier] = useState(0);
  const [label, setLabel] = useState("");
  const [outcome, setOutcome] = useState<RollOutcome | null>(null);
  const [rollId, setRollId] = useState(0);
  const [settled, setSettled] = useState(true);
  const [skinId, setSkinId] = useDiceSkin();

  const diceCount = totalDieCount(counts);

  const setCount = (sides: number, delta: number) => {
    setCounts((prev) => {
      const next = Math.max(0, Math.min(20, (prev[sides] ?? 0) + delta));
      return { ...prev, [sides]: next };
    });
  };

  const handleRoll = () => {
    if (diceCount === 0) return;
    setOutcome(computeRoll(counts, modifier, label));
    setRollId((r) => r + 1);
    setSettled(false);
  };

  const handleClear = () => {
    setCounts({});
    setModifier(0);
    setLabel("");
    setOutcome(null);
    setSettled(true);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-4xl font-bold font-serif tracking-tight flex items-center gap-3">
          <D20Icon className="w-8 h-8 text-primary" />
          Dice Roller
        </h1>
        <p className="text-muted-foreground mt-1">
          Build a roll, fling the dice across the tray, and watch them settle. No
          session required.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Controls */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-4 space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Dice
            </h2>
            {DIE_SIDES.map((sides) => {
              const count = counts[sides] ?? 0;
              return (
                <div key={sides} className="flex items-center justify-between gap-3">
                  <span className="font-mono font-medium w-12">{dieLabel(sides)}</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setCount(sides, -1)}
                      disabled={count === 0}
                      aria-label={`Remove one ${dieLabel(sides)}`}
                    >
                      <Minus className="w-4 h-4" />
                    </Button>
                    <span
                      className={`w-6 text-center font-mono font-bold ${count > 0 ? "text-primary" : "text-muted-foreground"}`}
                    >
                      {count}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setCount(sides, 1)}
                      aria-label={`Add one ${dieLabel(sides)}`}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-card border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Modifier
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setModifier((m) => m - 1)}
                  aria-label="Decrease modifier"
                >
                  <Minus className="w-4 h-4" />
                </Button>
                <span className="w-10 text-center font-mono font-bold">
                  {modifier >= 0 ? `+${modifier}` : modifier}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setModifier((m) => m + 1)}
                  aria-label="Increase modifier"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label (e.g. Stealth check)"
              className="bg-background"
              maxLength={60}
            />
          </div>

          <div className="bg-card border border-border rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Dice Skin
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {DICE_SKINS.map((skin) => {
                const active = skin.id === skinId;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => setSkinId(skin.id)}
                    aria-pressed={active}
                    aria-label={`${skin.name} dice skin`}
                    className={`group flex flex-col items-center gap-1.5 rounded-md border p-2 transition ${active ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-primary/50"}`}
                  >
                    <span
                      className="h-8 w-8 rounded-md border shadow-inner"
                      style={{
                        backgroundColor: skin.body,
                        borderColor: skin.edge,
                        opacity: skin.transparent ? 0.7 : 1,
                      }}
                    />
                    <span
                      className={`text-[11px] font-medium ${active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"}`}
                    >
                      {skin.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={handleRoll}
              disabled={diceCount === 0 || !settled}
            >
              <Dices className="w-4 h-4 mr-2" />
              {outcome ? "Roll Again" : "Roll"}
            </Button>
            <Button variant="outline" size="icon" onClick={handleClear} title="Clear">
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Tray + results */}
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-gradient-to-b from-muted/40 to-card overflow-hidden">
            {outcome ? (
              <DiceTray3D
                rollId={rollId}
                dice={outcome.dice}
                onComplete={() => setSettled(true)}
                className="h-[360px]"
                skinId={skinId}
              />
            ) : (
              <div className="h-[360px] flex flex-col items-center justify-center text-muted-foreground gap-3">
                <D20Icon className="w-12 h-12 opacity-30" />
                <p className="text-sm">Pick your dice and roll.</p>
              </div>
            )}
          </div>

          {outcome && (
            <div
              className={`bg-card border border-border rounded-lg p-5 transition-opacity duration-300 ${settled ? "opacity-100" : "opacity-50"}`}
            >
              <div className="flex items-baseline justify-between flex-wrap gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="text-5xl font-bold font-mono text-primary tabular-nums">
                    {outcome.total}
                  </span>
                  <span className="text-sm text-muted-foreground font-mono">
                    {outcome.notation}
                  </span>
                </div>
                {outcome.label && (
                  <span className="text-sm font-medium text-foreground/80">
                    {outcome.label}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                {outcome.dice.map((d, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-sm font-mono"
                  >
                    <span className="text-muted-foreground">{dieLabel(d.sides)}</span>
                    <span className="font-bold">{d.value}</span>
                  </span>
                ))}
                {outcome.modifier !== 0 && (
                  <span className="inline-flex items-center rounded-md bg-primary/10 text-primary px-2.5 py-1 text-sm font-mono font-bold">
                    {outcome.modifier > 0 ? `+${outcome.modifier}` : outcome.modifier}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
