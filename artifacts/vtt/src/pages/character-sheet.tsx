import { useState, useRef } from "react";
import { useGetCharacter, useUpdateCharacter, getGetCharacterQueryKey, useListInventory, useAddInventoryItem, useUpdateInventoryItem, useDeleteInventoryItem, getListInventoryQueryKey, useGeneratePortrait } from "@workspace/api-client-react";
import { Shield, Heart, Swords, Move, Zap, Trash, Plus, Sparkles, Loader2, ArrowUp, BookOpen, Award, Maximize2 } from "lucide-react";
import { LevelUpDialog, type LevelUpPatch } from "@/components/character-builder/level-up-dialog";
import { PortraitLightbox } from "@/components/portrait-lightbox";
import { AssetImage } from "@/components/asset-image";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

const ABILITIES = [
  { key: "strength", label: "Strength", abbr: "STR" },
  { key: "dexterity", label: "Dexterity", abbr: "DEX" },
  { key: "constitution", label: "Constitution", abbr: "CON" },
  { key: "intelligence", label: "Intelligence", abbr: "INT" },
  { key: "wisdom", label: "Wisdom", abbr: "WIS" },
  { key: "charisma", label: "Charisma", abbr: "CHA" },
];

/**
 * Distills a concise, appearance-focused portrait prompt from the saved
 * character. Combines gender/race/class with a short snippet of the backstory
 * instead of dumping the full text. Falls back to race + class + name when no
 * backstory exists.
 */
function buildPortraitDescription(char: {
  name: string;
  race: string;
  className: string;
  gender?: string | null;
  backstory?: string | null;
}): string {
  const genderPart = char.gender ? `${char.gender.toLowerCase()} ` : "";
  const base = `A ${genderPart}${char.race} ${char.className} named ${char.name}`;
  const story = char.backstory?.trim();
  if (!story) return base;
  const firstSentence = story.split(/(?<=[.!?])\s/)[0] ?? story;
  const snippet =
    firstSentence.length > 180
      ? `${firstSentence.slice(0, 180).trim()}…`
      : firstSentence;
  return `${base}. ${snippet}`;
}

export function CharacterSheetPage({ id }: { id: string }) {
  const { data: char, isLoading } = useGetCharacter(id, { query: { enabled: !!id, queryKey: getGetCharacterQueryKey(id) } });
  const { data: inventory } = useListInventory(id, { query: { enabled: !!id, queryKey: getListInventoryQueryKey(id) } });
  
  const updateChar = useUpdateCharacter();
  const addItem = useAddInventoryItem();
  const updateItem = useUpdateInventoryItem();
  const deleteItem = useDeleteInventoryItem();
  const generatePortrait = useGeneratePortrait();
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [newItemName, setNewItemName] = useState("");
  const [newItemType, setNewItemType] = useState<"weapon"|"armor"|"shield"|"gear"|"consumable"|"treasure">("gear");
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isPortraitOpen, setIsPortraitOpen] = useState(false);
  const [isPortraitViewerOpen, setIsPortraitViewerOpen] = useState(false);
  const [portraitPrompt, setPortraitPrompt] = useState("");
  const [isLevelUpOpen, setIsLevelUpOpen] = useState(false);

  // Auto-save logic for HP
  const mutateFnRef = useRef(updateChar.mutate);
  mutateFnRef.current = updateChar.mutate;

  const handleHpChange = (field: "currentHp" | "maxHp" | "tempHp", val: string) => {
    const num = parseInt(val) || 0;
    queryClient.setQueryData(getGetCharacterQueryKey(id), (old: any) => old ? { ...old, [field]: num } : old);
    mutateFnRef.current({ characterId: id, data: { [field]: num } });
  };

  const handleEquipToggle = (itemId: string, equipped: boolean) => {
    updateItem.mutate({ itemId, data: { equipped } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInventoryQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetCharacterQueryKey(id) });
      }
    });
  };

  const handleDeleteItem = (itemId: string) => {
    deleteItem.mutate({ itemId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInventoryQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetCharacterQueryKey(id) });
      }
    });
  };

  const handleAddItem = () => {
    if (!newItemName) return;
    addItem.mutate({ characterId: id, data: { name: newItemName, itemType: newItemType, quantity: 1 } }, {
      onSuccess: () => {
        setIsAddItemOpen(false);
        setNewItemName("");
        queryClient.invalidateQueries({ queryKey: getListInventoryQueryKey(id) });
      }
    });
  };

  const openPortraitDialog = () => {
    if (char) setPortraitPrompt(buildPortraitDescription(char));
    setIsPortraitOpen(true);
  };

  const handleGeneratePortrait = () => {
    if (!char) return;
    const description =
      portraitPrompt.trim() ||
      `${char.race} ${char.className} named ${char.name}`;
    generatePortrait.mutate(
      { characterId: id, data: { description } },
      {
        onSuccess: () => {
          setIsPortraitOpen(false);
          setPortraitPrompt("");
          queryClient.invalidateQueries({ queryKey: getGetCharacterQueryKey(id) });
          toast({ title: "Portrait generated" });
        },
        onError: (err) => {
          const anyErr = err as { data?: { error?: string }; message?: string };
          toast({
            variant: "destructive",
            title: "Could not generate portrait",
            description:
              anyErr?.data?.error ??
              anyErr?.message ??
              "The AI service is unavailable right now. Please try again.",
          });
        },
      },
    );
  };

  const handleLevelUp = (patch: LevelUpPatch) => {
    queryClient.setQueryData(getGetCharacterQueryKey(id), (old: any) =>
      old ? { ...old, ...patch } : old,
    );
    updateChar.mutate(
      { characterId: id, data: patch },
      {
        onSuccess: () => {
          setIsLevelUpOpen(false);
          queryClient.invalidateQueries({ queryKey: getGetCharacterQueryKey(id) });
          toast({ title: `Leveled up to ${patch.level}` });
        },
        onError: (err) => {
          const anyErr = err as { data?: { error?: string }; message?: string };
          queryClient.invalidateQueries({ queryKey: getGetCharacterQueryKey(id) });
          toast({
            variant: "destructive",
            title: "Could not level up",
            description: anyErr?.data?.error ?? anyErr?.message ?? "Please try again.",
          });
        },
      },
    );
  };

  if (isLoading || !char) {
    return <div className="p-8 animate-pulse text-center">Loading character...</div>;
  }

  return (
    <div className="min-h-full bg-background flex flex-col xl:flex-row">
      {/* Left Column: Stats & Abilities */}
      <div className="w-full xl:w-[400px] border-r border-border bg-card p-6 flex flex-col gap-6 overflow-y-auto custom-scrollbar">
        <div className="flex gap-4 items-center">
          <button
            type="button"
            onClick={() => (char.portraitUrl ? setIsPortraitViewerOpen(true) : openPortraitDialog())}
            className="group w-20 h-20 rounded-xl bg-muted border-2 border-primary/20 overflow-hidden flex-shrink-0 relative"
            title={char.portraitUrl ? "View portrait" : "Generate portrait"}
          >
            {char.portraitUrl ? (
              <AssetImage src={char.portraitUrl} alt={char.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-bold text-3xl font-serif">
                {char.name.charAt(0)}
              </div>
            )}
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              {char.portraitUrl ? (
                <Maximize2 className="w-5 h-5 text-white" />
              ) : (
                <Sparkles className="w-5 h-5 text-white" />
              )}
            </div>
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold font-serif truncate text-foreground">{char.name}</h1>
            <p className="text-sm text-muted-foreground truncate">
              {char.subrace || char.race} {char.subclass ? `${char.subclass} ` : ""}{char.className} • Lvl {char.level}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 h-7 text-xs"
                onClick={openPortraitDialog}
              >
                <Sparkles className="w-3.5 h-3.5" /> {char.portraitUrl ? "Regenerate" : "Portrait"}
              </Button>
              <Button
                size="sm"
                className="gap-1.5 h-7 text-xs"
                disabled={char.level >= 20}
                onClick={() => setIsLevelUpOpen(true)}
              >
                <ArrowUp className="w-3.5 h-3.5" /> Level Up
              </Button>
            </div>
          </div>
        </div>

        <LevelUpDialog
          open={isLevelUpOpen}
          onOpenChange={setIsLevelUpOpen}
          isPending={updateChar.isPending}
          onApply={handleLevelUp}
          char={{
            className: char.className,
            subclass: char.subclass ?? null,
            level: char.level,
            maxHp: char.maxHp,
            currentHp: char.currentHp,
            strength: char.strength,
            dexterity: char.dexterity,
            constitution: char.constitution,
            intelligence: char.intelligence,
            wisdom: char.wisdom,
            charisma: char.charisma,
            feats: char.feats ?? [],
            cantrips: char.cantrips ?? [],
            spells: char.spells ?? [],
          }}
        />

        <Dialog open={isPortraitOpen} onOpenChange={setIsPortraitOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Generate Portrait</DialogTitle>
              <DialogDescription>
                We've drafted a description from your character's story — tweak it
                or use it as-is, then generate.
              </DialogDescription>
            </DialogHeader>
            <div className="py-2 space-y-2">
              <Label>Description</Label>
              <Input
                value={portraitPrompt}
                onChange={(e) => setPortraitPrompt(e.target.value)}
                placeholder={`${char.race} ${char.className}, weathered cloak, glowing eyes...`}
              />
            </div>
            <DialogFooter>
              <Button onClick={handleGeneratePortrait} disabled={generatePortrait.isPending} className="gap-2">
                {generatePortrait.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Generate
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <PortraitLightbox
          open={isPortraitViewerOpen}
          onOpenChange={setIsPortraitViewerOpen}
          src={char.portraitUrl}
          alt={char.name}
          onRegenerate={() => {
            setIsPortraitViewerOpen(false);
            openPortraitDialog();
          }}
        />

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-background border border-border rounded-xl p-3 flex flex-col items-center justify-center relative">
            <Shield className="w-6 h-6 text-primary absolute top-2 right-2 opacity-10" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Armor Class</span>
            <span className="text-3xl font-bold font-mono mt-1">{char.derived.armorClass}</span>
          </div>
          <div className="bg-background border border-border rounded-xl p-3 flex flex-col items-center justify-center relative">
            <Zap className="w-6 h-6 text-primary absolute top-2 right-2 opacity-10" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Initiative</span>
            <span className="text-3xl font-bold font-mono mt-1">{char.derived.initiative >= 0 ? `+${char.derived.initiative}` : char.derived.initiative}</span>
          </div>
          <div className="bg-background border border-border rounded-xl p-3 flex flex-col items-center justify-center relative">
            <Move className="w-6 h-6 text-primary absolute top-2 right-2 opacity-10" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Speed</span>
            <span className="text-3xl font-bold font-mono mt-1">{char.speed}</span>
          </div>
        </div>

        <div className="bg-background border border-border rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-destructive font-bold">
              <Heart className="w-5 h-5 fill-current" /> Hit Points
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Current</Label>
              <Input type="number" value={char.currentHp} onChange={(e) => handleHpChange("currentHp", e.target.value)} className="font-mono text-lg text-center" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Max</Label>
              <Input type="number" value={char.maxHp} onChange={(e) => handleHpChange("maxHp", e.target.value)} className="font-mono text-lg text-center" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Temp</Label>
              <Input type="number" value={char.tempHp || 0} onChange={(e) => handleHpChange("tempHp", e.target.value)} className="font-mono text-lg text-center text-primary" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">Ability Scores</h3>
          {ABILITIES.map(ab => {
            const score = (char as any)[ab.key] as number;
            const mod = (char.derived.abilityModifiers as any)[ab.key] as number;
            return (
              <div key={ab.key} className="flex items-center gap-4 bg-background border border-border rounded-lg p-2 hover:border-primary/50 transition-colors">
                <div className="w-12 text-center text-xs font-bold text-muted-foreground">{ab.abbr}</div>
                <div className="w-10 text-center font-mono text-lg">{score}</div>
                <div className="flex-1 flex justify-end pr-4">
                  <div className="w-12 h-10 bg-muted rounded-md flex items-center justify-center font-bold font-mono text-xl border border-border">
                    {mod >= 0 ? `+${mod}` : mod}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Column: Skills, Inventory, Spells */}
      <div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
        <Tabs defaultValue="skills" className="w-full">
          <TabsList className="mb-6 bg-card border border-border">
            <TabsTrigger value="skills">Skills & Saves</TabsTrigger>
            <TabsTrigger value="spells">Spells & Feats</TabsTrigger>
            <TabsTrigger value="inventory">Inventory</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
          </TabsList>
          
          <TabsContent value="skills" className="space-y-6 animate-in fade-in">
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="py-4">
                  <CardTitle className="text-lg">Saving Throws</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  {char.derived.savingThrows.map(st => (
                    <div key={st.name} className="flex items-center justify-between py-1 border-b border-border/50 last:border-0">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full border ${st.proficient ? 'bg-primary border-primary' : 'border-muted-foreground'}`} />
                        <span className="text-sm font-medium">{st.name}</span>
                      </div>
                      <span className="font-mono font-bold">{st.modifier >= 0 ? `+${st.modifier}` : st.modifier}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="py-4">
                  <CardTitle className="text-lg flex justify-between items-center">
                    Skills
                    <div className="text-sm font-normal text-muted-foreground">Prof Bonus: <span className="font-bold text-foreground">+{char.derived.proficiencyBonus}</span></div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  {char.derived.skills.map(sk => (
                    <div key={sk.name} className="flex items-center justify-between py-1 border-b border-border/50 last:border-0 hover:bg-muted/50 px-2 -mx-2 rounded transition-colors">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full border ${sk.proficient ? 'bg-primary border-primary' : 'border-muted-foreground'}`} />
                        <span className="text-sm">{sk.name}</span>
                        <span className="text-xs text-muted-foreground ml-1">({sk.ability?.slice(0,3).toUpperCase()})</span>
                      </div>
                      <span className="font-mono font-bold">{sk.modifier >= 0 ? `+${sk.modifier}` : sk.modifier}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="py-4">
                  <CardTitle className="text-lg flex items-center gap-2"><Swords className="w-5 h-5 text-primary" /> Attacks</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  {char.derived.attackBonuses.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-2">No weapons equipped.</p>
                  ) : (
                    char.derived.attackBonuses.map((atk, i) => (
                      <div key={`${atk.name}-${i}`} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                        <div>
                          <span className="text-sm font-medium">{atk.name}</span>
                          {atk.ability && <span className="text-xs text-muted-foreground ml-2">({atk.ability})</span>}
                        </div>
                        <div className="flex items-center gap-4 font-mono text-sm">
                          <span className="font-bold">{atk.attackBonus >= 0 ? `+${atk.attackBonus}` : atk.attackBonus}</span>
                          {atk.damage && <span className="text-muted-foreground">{atk.damage}{atk.damageType ? ` ${atk.damageType}` : ""}</span>}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {char.derived.spellcasting && (
                <Card>
                  <CardHeader className="py-4">
                    <CardTitle className="text-lg flex items-center gap-2"><Zap className="w-5 h-5 text-primary" /> Spellcasting</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-muted/50 rounded-md p-2">
                        <div className="text-xs text-muted-foreground uppercase tracking-wider">Ability</div>
                        <div className="font-bold text-sm">{char.derived.spellcasting.ability.slice(0,3).toUpperCase()}</div>
                      </div>
                      <div className="bg-muted/50 rounded-md p-2">
                        <div className="text-xs text-muted-foreground uppercase tracking-wider">Save DC</div>
                        <div className="font-bold font-mono">{char.derived.spellcasting.spellSaveDc}</div>
                      </div>
                      <div className="bg-muted/50 rounded-md p-2">
                        <div className="text-xs text-muted-foreground uppercase tracking-wider">Atk Bonus</div>
                        <div className="font-bold font-mono">{char.derived.spellcasting.spellAttackBonus >= 0 ? `+${char.derived.spellcasting.spellAttackBonus}` : char.derived.spellcasting.spellAttackBonus}</div>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Spell Slots</div>
                      <div className="flex flex-wrap gap-2">
                        {char.derived.spellcasting.slots.map(slot => (
                          <div key={slot.level} className="flex items-center gap-1.5 bg-muted/50 rounded-md px-2.5 py-1">
                            <span className="text-xs text-muted-foreground">Lv {slot.level}</span>
                            <span className="font-mono font-bold text-sm">{slot.total}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="spells" className="space-y-6 animate-in fade-in">
            {char.derived.spellcasting ? (
              <Card>
                <CardHeader className="py-4">
                  <CardTitle className="text-lg flex items-center justify-between">
                    <span className="flex items-center gap-2"><BookOpen className="w-5 h-5 text-primary" /> Spellbook</span>
                    <div className="flex gap-3 text-xs font-normal text-muted-foreground">
                      <span>DC <span className="font-bold text-foreground font-mono">{char.derived.spellcasting.spellSaveDc}</span></span>
                      <span>Atk <span className="font-bold text-foreground font-mono">{char.derived.spellcasting.spellAttackBonus >= 0 ? `+${char.derived.spellcasting.spellAttackBonus}` : char.derived.spellcasting.spellAttackBonus}</span></span>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Cantrips</h4>
                      {char.derived.spellcasting.cantripsKnown != null && (
                        <span className="text-xs text-muted-foreground font-mono">{(char.cantrips ?? []).length}/{char.derived.spellcasting.cantripsKnown}</span>
                      )}
                    </div>
                    {(char.cantrips ?? []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">No cantrips known.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {(char.cantrips ?? []).map((c) => (
                          <span key={c} className="text-sm bg-muted/50 border border-border rounded-md px-2.5 py-1">{c}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                        {char.derived.spellcasting.preparesSpells ? "Prepared Spells" : "Spells Known"}
                      </h4>
                      {(() => {
                        const sc = char.derived.spellcasting;
                        const limit = sc.preparesSpells ? sc.spellsPrepared : sc.spellsKnown;
                        return limit != null ? (
                          <span className="text-xs text-muted-foreground font-mono">{(char.spells ?? []).length}/{limit}</span>
                        ) : null;
                      })()}
                    </div>
                    {(char.spells ?? []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">No spells known.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {(char.spells ?? []).map((s) => (
                          <span key={s} className="text-sm bg-muted/50 border border-border rounded-md px-2.5 py-1">{s}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">Spell Slots</h4>
                    <div className="flex flex-wrap gap-2">
                      {char.derived.spellcasting.slots.map((slot) => (
                        <div key={slot.level} className="flex items-center gap-1.5 bg-muted/50 rounded-md px-2.5 py-1">
                          <span className="text-xs text-muted-foreground">Lv {slot.level}</span>
                          <span className="font-mono font-bold text-sm">{slot.total}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  This character is not a spellcaster.
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="py-4">
                <CardTitle className="text-lg flex items-center gap-2"><Award className="w-5 h-5 text-primary" /> Feats</CardTitle>
              </CardHeader>
              <CardContent>
                {(char.feats ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No feats taken.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(char.feats ?? []).map((f) => (
                      <span key={f} className="text-sm bg-muted/50 border border-border rounded-md px-2.5 py-1">{f}</span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="inventory" className="animate-in fade-in">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between py-4">
                <CardTitle>Equipment & Inventory</CardTitle>
                <Dialog open={isAddItemOpen} onOpenChange={setIsAddItemOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="gap-2"><Plus className="w-4 h-4"/> Add Item</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Inventory Item</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Item Name</Label>
                        <Input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="e.g. Longsword" />
                      </div>
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <Select value={newItemType} onValueChange={(v: any) => setNewItemType(v)}>
                          <SelectTrigger><SelectValue/></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="weapon">Weapon</SelectItem>
                            <SelectItem value="armor">Armor</SelectItem>
                            <SelectItem value="shield">Shield</SelectItem>
                            <SelectItem value="gear">Gear</SelectItem>
                            <SelectItem value="consumable">Consumable</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddItemOpen(false)}>Cancel</Button>
                      <Button onClick={handleAddItem}>Add</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {inventory?.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">Inventory is empty.</div>
                ) : (
                  <div className="space-y-2">
                    {inventory?.map(item => (
                      <div key={item.id} className="flex items-center justify-between p-3 border border-border rounded-lg bg-background hover:border-primary/30 transition-colors">
                        <div className="flex items-center gap-3">
                          <Checkbox 
                            checked={item.equipped} 
                            onCheckedChange={(c) => handleEquipToggle(item.id, !!c)}
                            title="Equip item"
                          />
                          <div>
                            <p className="font-medium">{item.name} <span className="text-muted-foreground text-xs font-normal px-2 py-0.5 bg-muted rounded ml-2">{item.itemType}</span></p>
                            {(item.damage || item.armorClass) && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {item.damage && `Damage: ${item.damage} ${item.damageType || ''}`}
                                {item.armorClass && ` AC: ${item.armorClass}`}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-sm font-mono bg-muted px-2 py-1 rounded">Qty: {item.quantity}</div>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteItem(item.id)} className="text-muted-foreground hover:text-destructive">
                            <Trash className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="details" className="animate-in fade-in">
            <Card>
              <CardHeader>
                <CardTitle>Backstory & Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label className="text-muted-foreground">Alignment</Label>
                    <p className="font-medium">{char.alignment || "Unaligned"}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Background</Label>
                    <p className="font-medium">{char.background}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Backstory</Label>
                    <div className="mt-2 text-sm leading-relaxed p-4 bg-muted/50 rounded-lg border border-border whitespace-pre-wrap">
                      {char.backstory || "No backstory recorded."}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}