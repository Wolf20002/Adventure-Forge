import { Wand2 } from "lucide-react";
import { DmToolsPanel } from "@/components/ai/dm-tools-panel";

export function DmToolsPage() {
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
      <DmToolsPanel />
    </div>
  );
}
