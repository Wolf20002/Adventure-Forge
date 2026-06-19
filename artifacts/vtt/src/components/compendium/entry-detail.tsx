import { useState } from "react";
import type { CompendiumEntry } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArtThumb } from "@/components/art-thumb";
import { PortraitLightbox } from "@/components/portrait-lightbox";

type Data = Record<string, unknown>;

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.length > 0 ? v : undefined;
const strArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

function titleize(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function DescBlock({ desc }: { desc: string[] }) {
  if (!desc.length) return null;
  return (
    <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
      {desc.map((p, i) => (
        <p key={i} className="whitespace-pre-wrap">
          {p}
        </p>
      ))}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h4>
      {children}
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="flex justify-between gap-4 text-sm py-1 border-b border-border/40 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}

function AbilityScores({ scores }: { scores: Data }) {
  const order: [string, string][] = [
    ["strength", "STR"],
    ["dexterity", "DEX"],
    ["constitution", "CON"],
    ["intelligence", "INT"],
    ["wisdom", "WIS"],
    ["charisma", "CHA"],
  ];
  const mod = (n: number) => {
    const m = Math.floor((n - 10) / 2);
    return m >= 0 ? `+${m}` : `${m}`;
  };
  return (
    <div className="grid grid-cols-6 gap-2 text-center">
      {order.map(([key, label]) => {
        const v = scores[key];
        if (typeof v !== "number") return null;
        return (
          <div key={key} className="rounded-md bg-muted/40 p-2">
            <div className="text-[10px] font-semibold uppercase text-muted-foreground">
              {label}
            </div>
            <div className="font-bold">{v}</div>
            <div className="text-xs text-muted-foreground">{mod(v)}</div>
          </div>
        );
      })}
    </div>
  );
}

function NamedEntries({ entries }: { entries: unknown }) {
  if (!Array.isArray(entries)) return null;
  const items = entries.filter(
    (e): e is { name?: string; desc?: string } =>
      typeof e === "object" && e !== null,
  );
  if (!items.length) return null;
  return (
    <div className="space-y-3">
      {items.map((e, i) => (
        <div key={i} className="text-sm">
          {e.name && <span className="font-semibold">{e.name}. </span>}
          <span className="text-foreground/90 whitespace-pre-wrap">
            {e.desc}
          </span>
        </div>
      ))}
    </div>
  );
}

function SpellDetail({ data }: { data: Data }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-x-6">
        <StatRow label="Casting Time" value={str(data.castingTime)} />
        <StatRow label="Range" value={str(data.range)} />
        <StatRow label="Duration" value={str(data.duration)} />
        <StatRow
          label="Components"
          value={strArr(data.components).join(", ") || undefined}
        />
        <StatRow
          label="Concentration"
          value={data.concentration ? "Yes" : undefined}
        />
        <StatRow label="Ritual" value={data.ritual ? "Yes" : undefined} />
        <StatRow label="Attack Type" value={str(data.attackType)} />
        <StatRow label="Material" value={str(data.material)} />
      </div>
      {strArr(data.classes).length > 0 && (
        <Section title="Classes">
          <div className="flex flex-wrap gap-1.5">
            {strArr(data.classes).map((c) => (
              <Badge key={c} variant="secondary">
                {c}
              </Badge>
            ))}
          </div>
        </Section>
      )}
      <Separator />
      <DescBlock desc={strArr(data.desc)} />
      {strArr(data.higherLevel).length > 0 && (
        <Section title="At Higher Levels">
          <DescBlock desc={strArr(data.higherLevel)} />
        </Section>
      )}
    </div>
  );
}

function MonsterDetail({ data }: { data: Data }) {
  const speed =
    data.speed && typeof data.speed === "object"
      ? Object.entries(data.speed as Data)
          .map(([k, v]) => `${k} ${v}`)
          .join(", ")
      : undefined;
  const ac = Array.isArray(data.armorClass)
    ? (data.armorClass as Data[])
        .map((a) => a?.value)
        .filter((v) => v !== undefined)
        .join(", ")
    : undefined;
  const senses =
    data.senses && typeof data.senses === "object"
      ? Object.entries(data.senses as Data)
          .map(([k, v]) => `${titleize(k)} ${v}`)
          .join(", ")
      : undefined;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-x-6">
        <StatRow label="Armor Class" value={ac} />
        <StatRow
          label="Hit Points"
          value={
            typeof data.hitPoints === "number"
              ? `${data.hitPoints}${str(data.hitDice) ? ` (${data.hitDice})` : ""}`
              : undefined
          }
        />
        <StatRow label="Speed" value={speed} />
        <StatRow label="Alignment" value={str(data.alignment)} />
        <StatRow
          label="Proficiency Bonus"
          value={
            typeof data.proficiencyBonus === "number"
              ? `+${data.proficiencyBonus}`
              : undefined
          }
        />
        <StatRow
          label="XP"
          value={typeof data.xp === "number" ? data.xp : undefined}
        />
      </div>
      {!!data.abilityScores && typeof data.abilityScores === "object" && (
        <AbilityScores scores={data.abilityScores as Data} />
      )}
      <div className="grid grid-cols-1 gap-x-6">
        <StatRow label="Senses" value={senses} />
        <StatRow label="Languages" value={str(data.languages)} />
        <StatRow
          label="Damage Resistances"
          value={strArr(data.damageResistances).join(", ") || undefined}
        />
        <StatRow
          label="Damage Immunities"
          value={strArr(data.damageImmunities).join(", ") || undefined}
        />
        <StatRow
          label="Damage Vulnerabilities"
          value={strArr(data.damageVulnerabilities).join(", ") || undefined}
        />
        <StatRow
          label="Condition Immunities"
          value={strArr(data.conditionImmunities).join(", ") || undefined}
        />
      </div>
      {Array.isArray(data.specialAbilities) &&
        (data.specialAbilities as unknown[]).length > 0 && (
          <>
            <Separator />
            <Section title="Special Abilities">
              <NamedEntries entries={data.specialAbilities} />
            </Section>
          </>
        )}
      {Array.isArray(data.actions) &&
        (data.actions as unknown[]).length > 0 && (
          <Section title="Actions">
            <NamedEntries entries={data.actions} />
          </Section>
        )}
      {Array.isArray(data.legendaryActions) &&
        (data.legendaryActions as unknown[]).length > 0 && (
          <Section title="Legendary Actions">
            <NamedEntries entries={data.legendaryActions} />
          </Section>
        )}
    </div>
  );
}

function AbilityBonusList({ bonuses }: { bonuses: unknown }) {
  if (!Array.isArray(bonuses)) return null;
  const items = bonuses.filter(
    (b): b is { ability?: string; bonus?: number } =>
      typeof b === "object" && b !== null,
  );
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((b, i) => (
        <Badge key={i} variant="secondary">
          {b.ability} {b.bonus !== undefined && b.bonus >= 0 ? `+${b.bonus}` : b.bonus}
        </Badge>
      ))}
    </div>
  );
}

function BadgeList({ values }: { values: string[] }) {
  if (!values.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <Badge key={v} variant="outline">
          {v}
        </Badge>
      ))}
    </div>
  );
}

function GenericDetail({ data, skip: extra }: { data: Data; skip?: string[] }) {
  const skip = new Set([
    "desc",
    "summary",
    "level",
    "school",
    "classes",
    "challengeRating",
    "monsterType",
    "rarity",
    "imageUrl",
    ...(extra ?? []),
  ]);
  return (
    <div className="space-y-4">
      <DescBlock desc={strArr(data.desc)} />
      {Object.entries(data).map(([key, value]) => {
        if (skip.has(key)) return null;
        if (value === null || value === undefined || value === "") return null;
        if (Array.isArray(value)) {
          const arr = value as unknown[];
          if (!arr.length) return null;
          if (arr.every((x) => typeof x === "string")) {
            return (
              <Section key={key} title={titleize(key)}>
                <BadgeList values={arr as string[]} />
              </Section>
            );
          }
          return (
            <Section key={key} title={titleize(key)}>
              <NamedEntries entries={arr} />
            </Section>
          );
        }
        if (typeof value === "object") {
          const obj = value as Data;
          if (Array.isArray(obj.desc)) {
            return (
              <Section key={key} title={str(obj.name) ?? titleize(key)}>
                <DescBlock desc={strArr(obj.desc)} />
              </Section>
            );
          }
          return null;
        }
        return (
          <StatRow key={key} label={titleize(key)} value={String(value)} />
        );
      })}
    </div>
  );
}

export function EntryDetail({
  entry,
  art,
}: {
  entry: CompendiumEntry;
  art?: {
    url?: string | null;
    pending: boolean;
    onGenerate: () => void;
  };
}) {
  const data = (entry.data ?? {}) as Data;
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null,
  );
  let body: React.ReactNode;
  if (entry.category === "spells") body = <SpellDetail data={data} />;
  else if (entry.category === "monsters") body = <MonsterDetail data={data} />;
  else if (entry.category === "subraces" || entry.category === "races") {
    body = (
      <div className="space-y-4">
        {!!(data.abilityBonuses ?? data.abilityScoreIncreases) && (
          <Section title="Ability Score Increases">
            <AbilityBonusList
              bonuses={data.abilityBonuses ?? data.abilityScoreIncreases}
            />
          </Section>
        )}
        {(str(data.size) || data.speed !== undefined) && (
          <div className="grid grid-cols-2 gap-x-6">
            <StatRow label="Size" value={str(data.size)} />
            <StatRow
              label="Speed"
              value={
                typeof data.speed === "number"
                  ? `${data.speed} ft.`
                  : str(data.speed)
              }
            />
          </div>
        )}
        <GenericDetail
          data={data}
          skip={["size", "speed", "abilityScoreIncreases", "abilityBonuses"]}
        />
      </div>
    );
  } else body = <GenericDetail data={data} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={entry.source === "homebrew" ? "default" : "secondary"}>
          {entry.source === "homebrew" ? "Homebrew" : "SRD"}
        </Badge>
        {typeof entry.level === "number" && (
          <Badge variant="outline">
            {entry.level === 0 ? "Cantrip" : `Level ${entry.level}`}
          </Badge>
        )}
        {entry.school && <Badge variant="outline">{entry.school}</Badge>}
        {entry.monsterType && (
          <Badge variant="outline">{entry.monsterType}</Badge>
        )}
        {typeof entry.challengeRating === "number" && (
          <Badge variant="outline">CR {entry.challengeRating}</Badge>
        )}
        {entry.rarity && <Badge variant="outline">{entry.rarity}</Badge>}
      </div>
      {art && (
        <div className="flex items-start gap-3">
          <ArtThumb
            url={art.url}
            pending={art.pending}
            onGenerate={art.onGenerate}
            label="art"
            onView={
              art.url
                ? () =>
                    setLightbox({
                      src: art.url as string,
                      alt: `${entry.name} art`,
                    })
                : undefined
            }
          />
          <p className="text-xs text-muted-foreground">
            {entry.source === "homebrew"
              ? "AI art is saved with this item."
              : "Generating art creates an editable homebrew copy of this item."}
          </p>
        </div>
      )}
      {body}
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
