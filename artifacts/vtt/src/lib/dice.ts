export const DIE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;
export type DieSides = (typeof DIE_SIDES)[number];

export interface DieValue {
  sides: number;
  value: number;
}

export interface RollOutcome {
  notation: string;
  label?: string;
  dice: DieValue[];
  modifier: number;
  total: number;
}

const DIE_LABELS: Record<number, string> = {
  4: "d4",
  6: "d6",
  8: "d8",
  10: "d10",
  12: "d12",
  20: "d20",
  100: "d100",
};

export function dieLabel(sides: number): string {
  return DIE_LABELS[sides] ?? `d${sides}`;
}

/** Cryptographically-seeded integer in [1, sides]. Falls back to Math.random. */
export function rollDie(sides: number): number {
  if (sides < 1) return 1;
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const max = Math.floor(0xffffffff / sides) * sides;
    const buf = new Uint32Array(1);
    let n = 0;
    do {
      crypto.getRandomValues(buf);
      n = buf[0];
    } while (n >= max);
    return (n % sides) + 1;
  }
  return Math.floor(Math.random() * sides) + 1;
}

/**
 * Build a standard dice notation string from per-die counts and a modifier,
 * e.g. { 20: 2, 6: 1 } with modifier 3 -> "2d20 + 1d6 + 3".
 */
export function buildNotation(
  counts: Partial<Record<number, number>>,
  modifier: number,
): string {
  const parts: string[] = [];
  for (const sides of DIE_SIDES) {
    const count = counts[sides] ?? 0;
    if (count > 0) parts.push(`${count}d${sides}`);
  }
  let notation = parts.join(" + ");
  if (modifier > 0) notation += `${notation ? " + " : ""}${modifier}`;
  else if (modifier < 0) notation += `${notation ? " - " : " -"}${Math.abs(modifier)}`;
  return notation || "0";
}

/**
 * Roll a set of dice client-side (no session). Returns the per-die values plus
 * the summed total including the flat modifier.
 */
export function computeRoll(
  counts: Partial<Record<number, number>>,
  modifier: number,
  label?: string,
): RollOutcome {
  const dice: DieValue[] = [];
  for (const sides of DIE_SIDES) {
    const count = counts[sides] ?? 0;
    for (let i = 0; i < count; i++) {
      dice.push({ sides, value: rollDie(sides) });
    }
  }
  const diceTotal = dice.reduce((sum, d) => sum + d.value, 0);
  return {
    notation: buildNotation(counts, modifier),
    label: label?.trim() || undefined,
    dice,
    modifier,
    total: diceTotal + modifier,
  };
}

export function totalDieCount(counts: Partial<Record<number, number>>): number {
  return DIE_SIDES.reduce((sum, sides) => sum + (counts[sides] ?? 0), 0);
}
