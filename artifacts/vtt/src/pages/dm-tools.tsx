import { Wand2 } from "lucide-react";
import { useSearch } from "wouter";
import { DmToolsPanel } from "@/components/ai/dm-tools-panel";

type Section =
  | "npc"
  | "encounter"
  | "hooks"
  | "settlement"
  | "map"
  | "treasure"
  | "traps"
  | "tables"
  | "quests"
  | "puzzles"
  | "items";

const VALID_SECTIONS: Section[] = [
  "npc",
  "encounter",
  "hooks",
  "settlement",
  "map",
  "treasure",
  "traps",
  "tables",
  "quests",
  "puzzles",
  "items",
];

export function DmToolsPage() {
  const searchParams = useSearch();
  const sectionParam = new URLSearchParams(searchParams).get("section");
  const initialSection = VALID_SECTIONS.includes(sectionParam as Section)
    ? (sectionParam as Section)
    : undefined;

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-4xl font-bold font-serif tracking-tight flex items-center gap-3">
          <Wand2 className="w-8 h-8 text-primary" />
          DM Tools
        </h1>
        <p className="text-muted-foreground mt-1">
          Generate NPCs, encounters, hooks, settlements, and battle maps — saved
          to your personal library, no session required.
        </p>
      </div>
      <DmToolsPanel initialSection={initialSection} />
    </div>
  );
}
