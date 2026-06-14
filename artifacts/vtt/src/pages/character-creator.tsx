import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Save, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { 
  useListRaces, 
  useListClasses, 
  useListBackgrounds, 
  useListSkills, 
  useListEquipment,
  useCreateCharacter,
  useAddInventoryItem,
  useGenerateBackground,
  getListCharactersQueryKey 
} from "@workspace/api-client-react";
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

function calcMod(score: number) {
  return Math.floor((score - 10) / 2);
}

export function CharacterCreatorPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: races } = useListRaces();
  const { data: classes } = useListClasses();
  const { data: backgrounds } = useListBackgrounds();
  const { data: skills } = useListSkills();
  const { data: equipment } = useListEquipment();
  const createChar = useCreateCharacter();
  const addItem = useAddInventoryItem();
  const generateBackground = useGenerateBackground();

  const [name, setName] = useState("");
  const [raceId, setRaceId] = useState("");
  const [classId, setClassId] = useState("");
  const [backgroundId, setBackgroundId] = useState("");
  const [alignment, setAlignment] = useState("");
  
  const [scores, setScores] = useState<Record<string, number>>({
    strength: 10, dexterity: 10, constitution: 10,
    intelligence: 10, wisdom: 10, charisma: 10,
  });

  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [backstory, setBackstory] = useState("");

  const selectedRace = races?.find(r => r.name === raceId);
  const selectedClass = classes?.find(c => c.name === classId);
  const selectedBg = backgrounds?.find(b => b.name === backgroundId);

  // Compute final scores with race bonuses
  const finalScores = { ...scores };
  if (selectedRace?.abilityScoreIncreases) {
    for (const inc of selectedRace.abilityScoreIncreases) {
      if (finalScores[inc.ability.toLowerCase()] !== undefined) {
        finalScores[inc.ability.toLowerCase()] += inc.bonus;
      }
    }
  }

  const toggleSkill = (skill: string) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills(selectedSkills.filter(s => s !== skill));
    } else {
      setSelectedSkills([...selectedSkills, skill]);
    }
  };

  const toggleEquipment = (id: string) => {
    if (selectedEquipment.includes(id)) {
      setSelectedEquipment(selectedEquipment.filter(e => e !== id));
    } else {
      setSelectedEquipment([...selectedEquipment, id]);
    }
  };

  const handleSave = async () => {
    if (!name || !raceId || !classId || !backgroundId) {
      toast({ variant: "destructive", title: "Missing fields", description: "Name, Race, Class, and Background are required." });
      return;
    }

    try {
      const char = await createChar.mutateAsync({
        data: {
          name,
          race: raceId,
          className: classId,
          background: backgroundId,
          alignment,
          strength: finalScores.strength,
          dexterity: finalScores.dexterity,
          constitution: finalScores.constitution,
          intelligence: finalScores.intelligence,
          wisdom: finalScores.wisdom,
          charisma: finalScores.charisma,
          skillProficiencies: selectedSkills,
          backstory
        }
      });

      const chosen = (equipment ?? []).filter(e => selectedEquipment.includes(e.id));
      const equippedTypes = new Set<string>();
      for (const eq of chosen) {
        let equip = false;
        if ((eq.itemType === "armor" || eq.itemType === "shield" || eq.itemType === "weapon") && !equippedTypes.has(eq.itemType)) {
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
          }
        });
      }

      queryClient.invalidateQueries({ queryKey: getListCharactersQueryKey() });
      toast({ title: "Character Created", description: `${char.name} is ready for adventure.` });
      setLocation(`/characters/${char.id}`);
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    }
  };

  const handleGenerateBackground = () => {
    if (!raceId || !classId) return;
    generateBackground.mutate(
      {
        data: {
          race: raceId,
          className: classId,
          personality: selectedBg?.name ?? alignment ?? "",
          tone: alignment || "heroic",
        },
      },
      {
        onSuccess: (result) => {
          setBackstory(result.backstory);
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

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500 pb-32">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/characters")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold font-serif text-foreground">Create a Character</h1>
        </div>
        <Button onClick={handleSave} disabled={createChar.isPending} className="gap-2">
          <Save className="w-4 h-4" />
          {createChar.isPending ? "Saving..." : "Save Character"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Basics */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-6">
            <h2 className="text-xl font-serif font-semibold border-b border-border pb-2">Basics</h2>
            
            <div className="space-y-2">
              <Label>Character Name</Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Arannis" className="text-lg" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Race</Label>
                <Select value={raceId} onValueChange={setRaceId}>
                  <SelectTrigger><SelectValue placeholder="Select Race" /></SelectTrigger>
                  <SelectContent>
                    {races?.map(r => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {selectedRace && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{selectedRace.description}</p>}
              </div>

              <div className="space-y-2">
                <Label>Class</Label>
                <Select value={classId} onValueChange={setClassId}>
                  <SelectTrigger><SelectValue placeholder="Select Class" /></SelectTrigger>
                  <SelectContent>
                    {classes?.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {selectedClass && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{selectedClass.description}</p>}
              </div>

              <div className="space-y-2">
                <Label>Background</Label>
                <Select value={backgroundId} onValueChange={setBackgroundId}>
                  <SelectTrigger><SelectValue placeholder="Select Background" /></SelectTrigger>
                  <SelectContent>
                    {backgrounds?.map(b => <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Alignment</Label>
                <Select value={alignment} onValueChange={setAlignment}>
                  <SelectTrigger><SelectValue placeholder="Select Alignment" /></SelectTrigger>
                  <SelectContent>
                    {["Lawful Good", "Neutral Good", "Chaotic Good", "Lawful Neutral", "True Neutral", "Chaotic Neutral", "Lawful Evil", "Neutral Evil", "Chaotic Evil"].map(a => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Background & Details */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h2 className="text-xl font-serif font-semibold">Backstory</h2>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={generateBackground.isPending || !raceId || !classId}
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
            {!raceId || !classId ? (
              <p className="text-xs text-muted-foreground">
                Select a race and class to generate a backstory.
              </p>
            ) : null}
            <Textarea 
              value={backstory} 
              onChange={e => setBackstory(e.target.value)} 
              placeholder="Where did your hero come from?" 
              className="min-h-[150px]"
            />
          </div>

          {/* Starting Equipment */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-4">
            <h2 className="text-xl font-serif font-semibold border-b border-border pb-2">Starting Equipment</h2>
            <p className="text-xs text-muted-foreground">Select your starting gear. The first armor, shield, and weapon you choose are equipped automatically and factor into your derived stats.</p>
            {(["weapon", "armor", "shield", "gear", "consumable"] as const).map(type => {
              const group = equipment?.filter(e => e.itemType === type) ?? [];
              if (group.length === 0) return null;
              const labels: Record<string, string> = { weapon: "Weapons", armor: "Armor", shield: "Shields", gear: "Gear", consumable: "Consumables" };
              return (
                <div key={type} className="space-y-2">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{labels[type]}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {group.map(eq => {
                      const checked = selectedEquipment.includes(eq.id);
                      return (
                        <div key={eq.id} className={`flex items-start gap-2 p-2 rounded-md border transition-colors ${checked ? "border-primary bg-primary/5" : "border-border"}`}>
                          <Checkbox id={`eq-${eq.id}`} checked={checked} onCheckedChange={() => toggleEquipment(eq.id)} className="mt-0.5" />
                          <label htmlFor={`eq-${eq.id}`} className="flex-1 cursor-pointer">
                            <div className="text-sm font-medium leading-tight">{eq.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {eq.damage ? `${eq.damage} ${eq.damageType ?? ""}` : eq.armorClass ? `AC ${eq.armorClass}` : eq.armorClassBonus ? `+${eq.armorClassBonus} AC` : eq.cost}
                            </div>
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-8">
          {/* Abilities */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-6">
            <h2 className="text-xl font-serif font-semibold border-b border-border pb-2">Ability Scores</h2>
            <div className="space-y-4">
              {ABILITIES.map(ab => {
                const base = scores[ab.key];
                const final = finalScores[ab.key];
                const mod = calcMod(final);
                const isBoosted = final > base;

                return (
                  <div key={ab.key} className="flex items-center gap-3">
                    <div className="w-10 text-center font-bold text-muted-foreground">{ab.abbr}</div>
                    <Input 
                      type="number" 
                      value={base} 
                      onChange={e => setScores({ ...scores, [ab.key]: parseInt(e.target.value) || 10 })}
                      className="w-16 text-center font-mono"
                    />
                    <div className="flex-1 flex items-center justify-between px-3 py-1 bg-muted rounded-md border border-border">
                      <div className={`font-mono text-sm ${isBoosted ? "text-primary font-bold" : ""}`}>
                        {final}
                      </div>
                      <div className="font-mono font-bold text-lg">
                        {mod >= 0 ? `+${mod}` : mod}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Skills */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-4">
            <h2 className="text-xl font-serif font-semibold border-b border-border pb-2">Skills</h2>
            <p className="text-xs text-muted-foreground mb-4">Select proficiencies (some may come from your background or class).</p>
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
              {skills?.map(skill => {
                const bgProf = selectedBg?.skillProficiencies?.includes(skill.name);
                const isSelected = selectedSkills.includes(skill.name) || bgProf;
                return (
                  <div key={skill.id} className="flex items-center space-x-2">
                    <Checkbox 
                      id={`skill-${skill.id}`} 
                      checked={isSelected}
                      disabled={bgProf}
                      onCheckedChange={() => toggleSkill(skill.name)}
                    />
                    <label 
                      htmlFor={`skill-${skill.id}`} 
                      className={`text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ${bgProf ? 'text-primary' : ''}`}
                    >
                      {skill.name} <span className="text-muted-foreground font-normal text-xs ml-1">({skill.ability})</span>
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}