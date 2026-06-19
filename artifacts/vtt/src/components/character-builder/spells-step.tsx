import { useMemo } from "react";
import { useListCompendium } from "@workspace/api-client-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import type { SpellLimits } from "@/lib/dnd-rules";
import { sourceLabel } from "@/lib/use-homebrew-pref";

type SpellEntry = {
  id: string;
  name: string;
  level?: number | null;
  school?: string | null;
  classes?: string[];
  summary?: string | null;
  source?: string | null;
};

type Props = {
  className: string;
  limits: SpellLimits;
  cantrips: string[];
  spells: string[];
  onCantripsChange: (next: string[]) => void;
  onSpellsChange: (next: string[]) => void;
  source?: { source: "official" } | undefined;
};

export function SpellsStep({
  className,
  limits,
  cantrips,
  spells,
  onCantripsChange,
  onSpellsChange,
  source,
}: Props) {
  const { data, isLoading } = useListCompendium("spells", {
    className,
    ...(source ?? {}),
  });

  const classKey = className.trim().toLowerCase();

  const { cantripOptions, spellOptions } = useMemo(() => {
    const all = (data ?? []) as SpellEntry[];
    const legal = all.filter((s) => {
      const classes = (s.classes ?? []).map((c) => c.toLowerCase());
      return classes.length === 0 || classes.includes(classKey);
    });
    const cantripOptions = legal
      .filter((s) => (s.level ?? 0) === 0)
      .sort((a, b) => a.name.localeCompare(b.name));
    const spellOptions = legal
      .filter(
        (s) => (s.level ?? 0) > 0 && (s.level ?? 0) <= limits.maxSpellLevel,
      )
      .sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name));
    return { cantripOptions, spellOptions };
  }, [data, classKey, limits.maxSpellLevel]);

  const toggle = (
    list: string[],
    name: string,
    limit: number,
    onChange: (next: string[]) => void,
  ) => {
    if (list.includes(name)) {
      onChange(list.filter((n) => n !== name));
    } else if (list.length < limit) {
      onChange([...list, name]);
    }
  };

  const spellLimit = limits.preparesSpells
    ? limits.spellsPrepared
    : limits.spellsKnown;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
        <Spinner /> Loading spells...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <h3 className="font-semibold">Cantrips</h3>
          <Badge variant={cantrips.length > limits.cantripsKnown ? "destructive" : "secondary"}>
            {cantrips.length} / {limits.cantripsKnown}
          </Badge>
        </div>
        {cantripOptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No cantrips available for this class.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {cantripOptions.map((s) => {
              const checked = cantrips.includes(s.name);
              const atLimit = !checked && cantrips.length >= limits.cantripsKnown;
              return (
                <label
                  key={s.id}
                  className={`flex items-start gap-2 p-2 rounded-md border transition-colors cursor-pointer ${
                    checked
                      ? "border-primary bg-primary/5"
                      : atLimit
                        ? "border-border opacity-50"
                        : "border-border hover:border-primary/40"
                  }`}
                >
                  <Checkbox
                    checked={checked}
                    disabled={atLimit}
                    onCheckedChange={() =>
                      toggle(cantrips, s.name, limits.cantripsKnown, onCantripsChange)
                    }
                    className="mt-0.5"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="text-sm font-medium leading-tight block">
                      {s.name}
                      {sourceLabel(s.source) && (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          · {sourceLabel(s.source)}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {s.school}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {spellLimit != null && spellLimit > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h3 className="font-semibold">
              {limits.preparesSpells ? "Prepared Spells" : "Spells Known"}
            </h3>
            <Badge
              variant={spells.length > spellLimit ? "destructive" : "secondary"}
            >
              {spells.length} / {spellLimit}
            </Badge>
          </div>
          {spellOptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No leveled spells available yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {spellOptions.map((s) => {
                const checked = spells.includes(s.name);
                const atLimit = !checked && spells.length >= spellLimit;
                return (
                  <label
                    key={s.id}
                    className={`flex items-start gap-2 p-2 rounded-md border transition-colors cursor-pointer ${
                      checked
                        ? "border-primary bg-primary/5"
                        : atLimit
                          ? "border-border opacity-50"
                          : "border-border hover:border-primary/40"
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      disabled={atLimit}
                      onCheckedChange={() =>
                        toggle(spells, s.name, spellLimit, onSpellsChange)
                      }
                      className="mt-0.5"
                    />
                    <span className="flex-1 min-w-0">
                      <span className="text-sm font-medium leading-tight block">
                        {s.name}
                        {sourceLabel(s.source) && (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            · {sourceLabel(s.source)}
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Lv {s.level} · {s.school}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
