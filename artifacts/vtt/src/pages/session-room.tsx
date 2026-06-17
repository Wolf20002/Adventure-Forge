import { useState, useRef, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { useGetSession, useListMessages, useListSessionMembers, useListInitiative, useListSessionCharacters, useCreateMessage, useRollDice, useAddInitiativeEntry, useAdvanceInitiative, useUpdateInitiativeEntry, useDeleteInitiativeEntry, useSaveNpc, getGetSessionQueryKey, getListMessagesQueryKey, getListSessionMembersQueryKey, getListInitiativeQueryKey, getListSessionCharactersQueryKey, getListNpcsQueryKey } from "@workspace/api-client-react";
import { useSessionSocket, type NpcSuggestion, type SettlementImageReveal } from "@/hooks/use-socket";
import { resolveAssetUrl } from "@/components/map/use-html-image";
import { MapBoard } from "@/components/map/map-board";
import { AiToolsPanel } from "@/components/ai/ai-tools-panel";
import { DiceTray3D } from "@/components/dice/dice-tray-3d";
import { useDiceSkin } from "@/components/dice/use-dice-skin";
import { Send, Users, Menu, Shield, Sword, Plus, ArrowRight, Trash, MessageSquare, Map as MapIcon, Sparkles, X } from "lucide-react";
import { D20Icon } from "@/components/icons/d20-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

export function SessionRoomPage({ id }: { id: string }) {
  const { data: session, isLoading: sessionLoading } = useGetSession(id, { query: { enabled: !!id, queryKey: getGetSessionQueryKey(id) } });
  const { data: messages } = useListMessages(id, { query: { enabled: !!id, queryKey: getListMessagesQueryKey(id) } });
  const { data: members } = useListSessionMembers(id, { query: { enabled: !!id, queryKey: getListSessionMembersQueryKey(id) } });
  const { data: initiativeList } = useListInitiative(id, { query: { enabled: !!id, queryKey: getListInitiativeQueryKey(id) } });

  const [npcSuggestions, setNpcSuggestions] = useState<NpcSuggestion[]>([]);
  const [revealedImage, setRevealedImage] = useState<SettlementImageReveal | null>(null);
  const { isConnected } = useSessionSocket(id, {
    onNpcSuggestion: (s) => setNpcSuggestions((prev) => [s, ...prev].slice(0, 5)),
    onSettlementImageReveal: (r) => setRevealedImage(r),
  });
  const isDM = session?.role === "dm";
  const { data: partyCharacters } = useListSessionCharacters(id, { query: { enabled: !!id && isDM, queryKey: getListSessionCharactersQueryKey(id) } });
  const queryClient = useQueryClient();
  const saveNpc = useSaveNpc();

  const dismissSuggestion = (index: number) => {
    setNpcSuggestions((prev) => prev.filter((_, i) => i !== index));
  };

  const acceptSuggestion = (suggestion: NpcSuggestion, index: number) => {
    saveNpc.mutate(
      {
        sessionId: id,
        data: {
          ...suggestion.npc,
          source: "chat",
          locationKeyword: suggestion.locationKeyword,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListNpcsQueryKey(id) });
          dismissSuggestion(index);
        },
      },
    );
  };

  const createMsg = useCreateMessage();
  const rollDice = useRollDice();
  const addInit = useAddInitiativeEntry();
  const advanceInit = useAdvanceInitiative();
  const updateInit = useUpdateInitiativeEntry();
  const deleteInit = useDeleteInitiativeEntry();

  const [msgInput, setMsgInput] = useState("");
  const [view, setView] = useState<"chat" | "map" | "ai">("chat");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!msgInput.trim()) return;

    // Detect quick rolls like /r 1d20
    if (msgInput.startsWith("/r ") || msgInput.startsWith("/roll ")) {
      const notation = msgInput.replace(/^\/r(oll)?\s+/, "").trim();
      rollDice.mutate({ sessionId: id, data: { notation } });
    } else {
      createMsg.mutate({ sessionId: id, data: { content: msgInput } });
    }
    setMsgInput("");
  };

  const quickRoll = (notation: string) => {
    rollDice.mutate({ sessionId: id, data: { notation } });
  };

  // Animate newly-arrived rolls in the 3D tray (covers quick-rolls, /r and /roll
  // commands, and rolls broadcast from other players). The chat result card stays
  // the authoritative readout; this is a non-blocking flourish.
  const [activeRollDice, setActiveRollDice] = useState<{ sides: number; value: number }[] | null>(null);
  const [trayRollId, setTrayRollId] = useState(0);
  const seenRollIdsRef = useRef<Set<string>>(new Set());
  const rollSeededRef = useRef(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Queue so multiple rolls arriving together (e.g. a socket batch) each animate
  // in turn instead of only the last one playing.
  const rollQueueRef = useRef<{ sides: number; value: number }[][]>([]);
  const animatingRef = useRef(false);
  const [diceSkinId] = useDiceSkin();

  const startNextRoll = useCallback(() => {
    const next = rollQueueRef.current.shift();
    if (!next) {
      animatingRef.current = false;
      setActiveRollDice(null);
      return;
    }
    animatingRef.current = true;
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setActiveRollDice(next);
    setTrayRollId((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!messages) return;
    const rollMsgs = messages.filter((m) => m.kind === "roll" && m.roll);
    if (!rollSeededRef.current) {
      for (const m of rollMsgs) seenRollIdsRef.current.add(m.id);
      rollSeededRef.current = true;
      return;
    }
    const fresh = rollMsgs.filter((m) => !seenRollIdsRef.current.has(m.id));
    if (fresh.length === 0) return;
    for (const m of fresh) {
      seenRollIdsRef.current.add(m.id);
      if (m.roll) rollQueueRef.current.push(m.roll.dice);
    }
    if (!animatingRef.current) startNextRoll();
  }, [messages, startNextRoll]);

  const handleTrayComplete = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    // Keep the settled dice visible briefly, then play the next queued roll
    // (or clear the tray when the queue is empty).
    hideTimerRef.current = setTimeout(() => startNextRoll(), 1300);
  };

  useEffect(() => () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
  }, []);

  if (sessionLoading || !session) {
    return <div className="p-8 animate-pulse text-center">Loading session...</div>;
  }

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 shrink-0 shadow-sm z-10">
        <div className="flex items-center gap-3">
          <Link href="/app" className="text-muted-foreground hover:text-foreground">
            <Menu className="w-5 h-5" />
          </Link>
          <div className="h-4 w-px bg-border mx-1"></div>
          <h1 className="font-bold font-serif text-lg">{session.name}</h1>
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-red-500'} ml-2`} title={isConnected ? "Live" : "Disconnected"} />
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-muted rounded-md border border-border select-all">
            <span className="font-semibold text-foreground">Invite:</span> {session.inviteCode}
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="w-4 h-4" /> {members?.length || 0}
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Left/Middle: Chat & Play Area */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          <div className="flex items-center gap-1 px-3 pt-2 border-b border-border bg-card shrink-0">
            <button
              onClick={() => setView("chat")}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${view === "chat" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              <MessageSquare className="w-4 h-4" /> Chat
            </button>
            <button
              onClick={() => setView("map")}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${view === "map" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              <MapIcon className="w-4 h-4" /> Battle Map
            </button>
            {isDM && (
              <button
                onClick={() => setView("ai")}
                className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${view === "ai" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
              >
                <Sparkles className="w-4 h-4" /> AI Tools
              </button>
            )}
          </div>
          {view === "ai" && isDM ? (
            <AiToolsPanel sessionId={id} />
          ) : view === "map" ? (
            <div className="flex-1 min-h-0">
              <MapBoard sessionId={id} isDM={isDM} partyCharacters={partyCharacters} />
            </div>
          ) : (
          <>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar" ref={scrollRef}>
            {messages?.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-4 opacity-50">
                <D20Icon className="w-12 h-12" />
                <p>The adventure begins...</p>
              </div>
            )}
            {messages?.map(msg => (
              <div key={msg.id} className={`flex flex-col ${msg.kind === 'system' ? 'items-center' : 'items-start'} animate-in fade-in slide-in-from-bottom-2`}>
                {msg.kind === 'system' ? (
                  <div className="bg-muted/50 px-4 py-1 rounded-full text-xs text-muted-foreground border border-border/50">
                    {msg.content}
                  </div>
                ) : (
                  <div className="max-w-[85%]">
                    <div className="flex items-baseline gap-2 mb-1">
                      <span className="font-semibold text-sm text-primary">{msg.authorName}</span>
                      <span className="text-[10px] text-muted-foreground">{format(new Date(msg.createdAt), "HH:mm")}</span>
                    </div>
                    {msg.kind === 'roll' && msg.roll ? (
                      <div className="bg-card border border-border rounded-xl p-4 shadow-sm relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-bl-full -z-10 group-hover:bg-primary/10 transition-colors" />
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-sm font-medium text-muted-foreground">{msg.roll.notation} {msg.roll.label ? `• ${msg.roll.label}` : ''}</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-4xl font-black font-mono text-primary drop-shadow-sm">{msg.roll.total}</div>
                          <div className="flex flex-wrap gap-1 text-xs font-mono text-muted-foreground bg-muted/50 p-2 rounded-md border border-border/50">
                            [{msg.roll.dice.map(d => d.value).join(", ")}] {msg.roll.modifier ? (msg.roll.modifier > 0 ? `+${msg.roll.modifier}` : msg.roll.modifier) : ""}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-secondary text-secondary-foreground px-4 py-2 rounded-xl rounded-tl-sm shadow-sm border border-secondary-border">
                        {msg.content}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="p-4 bg-card border-t border-border flex flex-col gap-3 shrink-0 z-10">
            <div className="flex gap-2">
              {["d4", "d6", "d8", "d10", "d12", "d20"].map(die => (
                <Button key={die} variant="outline" size="sm" onClick={() => quickRoll(`1${die}`)} className="h-8 text-xs font-mono font-bold text-muted-foreground hover:text-primary hover:border-primary">
                  {die}
                </Button>
              ))}
            </div>
            <form onSubmit={handleSend} className="flex gap-2 relative">
              <Input 
                value={msgInput} 
                onChange={e => setMsgInput(e.target.value)} 
                placeholder="Send a message or /r 1d20+5" 
                className="bg-background shadow-inner pr-12"
                autoComplete="off"
              />
              <Button type="submit" size="icon" disabled={!msgInput.trim()} className="absolute right-1 top-1 bottom-1 h-auto w-10">
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </div>
          </>
          )}

          {activeRollDice && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4 animate-in fade-in duration-200">
              <div className="w-[min(92%,440px)] h-[300px] rounded-2xl border border-primary/30 bg-background/60 backdrop-blur-sm shadow-2xl">
                <DiceTray3D
                  rollId={trayRollId}
                  dice={activeRollDice}
                  onComplete={handleTrayComplete}
                  className="h-full"
                  skinId={diceSkinId}
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Initiative & Party */}
        <div className="w-[350px] border-l border-border bg-card flex flex-col shrink-0">
          <div className="p-4 border-b border-border bg-muted/20 flex justify-between items-center">
            <h2 className="font-serif font-bold text-lg flex items-center gap-2">
              <Sword className="w-5 h-5 text-primary" /> Initiative
            </h2>
            {isDM && (
              <div className="flex gap-2">
                <AddInitiativeDialog sessionId={id} />
                <Button size="sm" variant="secondary" onClick={() => advanceInit.mutate({ sessionId: id })} disabled={advanceInit.isPending || !initiativeList?.length}>
                  Next <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            )}
          </div>
          
          <ScrollArea className="flex-1 p-4">
            {initiativeList?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">Combat has not started.</div>
            ) : (
              <div className="space-y-2">
                {initiativeList?.map(entry => (
                  <div key={entry.id} className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${entry.isActive ? 'bg-primary/10 border-primary shadow-sm scale-[1.02]' : 'bg-background border-border'} ${entry.isEnemy ? 'border-destructive/30' : ''}`}>
                    <div className={`w-8 h-8 flex items-center justify-center font-mono font-bold text-sm rounded ${entry.isActive ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                      {entry.initiative}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center">
                        <span className={`font-medium truncate ${entry.isEnemy ? 'text-destructive' : 'text-foreground'}`}>{entry.name}</span>
                      </div>
                      {(entry.currentHp != null || entry.armorClass != null) && (
                        <div className="flex gap-3 text-xs mt-1 font-mono text-muted-foreground">
                          {entry.currentHp != null && <span className={entry.currentHp <= 0 ? "text-destructive font-bold" : ""}>HP: {entry.currentHp}{entry.maxHp ? `/${entry.maxHp}` : ''}</span>}
                          {entry.armorClass != null && <span>AC: {entry.armorClass}</span>}
                        </div>
                      )}
                    </div>
                    {isDM && (
                      <Button variant="ghost" size="icon" className="w-8 h-8 text-muted-foreground hover:text-destructive" onClick={() => deleteInit.mutate({ entryId: entry.id })}>
                        <Trash className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
            
            <div className="mt-8">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 px-1">Party</h3>
              {isDM ? (
                <div className="space-y-3">
                  {partyCharacters && partyCharacters.length > 0 ? (
                    partyCharacters.map(c => (
                      <div key={c.id} className="p-3 bg-background rounded-md border border-border space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{c.name}</span>
                          <span className="text-xs text-muted-foreground">{c.race} {c.className} {c.level}</span>
                        </div>
                        <div className="flex gap-3 text-xs font-mono">
                          <span className={c.currentHp <= 0 ? "text-destructive font-bold" : ""}>HP {c.currentHp}/{c.maxHp}{c.tempHp ? ` (+${c.tempHp})` : ""}</span>
                          <span>AC {c.derived.armorClass}</span>
                          <span>Init {c.derived.initiative >= 0 ? `+${c.derived.initiative}` : c.derived.initiative}</span>
                          <span>PP {c.derived.passivePerception}</span>
                        </div>
                        <div className="grid grid-cols-6 gap-1 text-center">
                          {(["strength","dexterity","constitution","intelligence","wisdom","charisma"] as const).map(ab => (
                            <div key={ab} className="bg-muted/50 rounded px-1 py-0.5">
                              <div className="text-[10px] text-muted-foreground uppercase">{ab.slice(0,3)}</div>
                              <div className="text-xs font-mono font-bold">{c.derived.abilityModifiers[ab] >= 0 ? `+${c.derived.abilityModifiers[ab]}` : c.derived.abilityModifiers[ab]}</div>
                            </div>
                          ))}
                        </div>
                        {c.derived.attackBonuses.length > 0 && (
                          <div className="text-xs text-muted-foreground">
                            <span className="font-semibold">Attacks: </span>
                            {c.derived.attackBonuses.map((a, i) => (
                              <span key={`${a.name}-${i}`}>{i > 0 ? ", " : ""}{a.name} ({a.attackBonus >= 0 ? `+${a.attackBonus}` : a.attackBonus}{a.damage ? `, ${a.damage}` : ""})</span>
                            ))}
                          </div>
                        )}
                        {c.derived.spellcasting && (
                          <div className="text-xs text-muted-foreground">
                            <span className="font-semibold">Spells: </span>
                            DC {c.derived.spellcasting.spellSaveDc}, Atk {c.derived.spellcasting.spellAttackBonus >= 0 ? `+${c.derived.spellcasting.spellAttackBonus}` : c.derived.spellcasting.spellAttackBonus} · Slots {c.derived.spellcasting.slots.map(s => `L${s.level}:${s.total}`).join(" ")}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground px-1">No player characters in this session yet.</p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {members?.filter(m => m.role === 'player').map(m => (
                    <div key={m.id} className="flex items-center justify-between p-2 bg-background rounded-md border border-border text-sm">
                      <div className="flex flex-col">
                        <span className="font-medium">{m.characterName || "No Character"}</span>
                        <span className="text-xs text-muted-foreground">{m.displayName}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>

      {isDM && npcSuggestions.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-3 w-[340px] max-w-[calc(100vw-2rem)]">
          {npcSuggestions.map((s, i) => (
            <div
              key={`${s.npc.name}-${i}`}
              className="bg-card border border-primary/40 rounded-xl shadow-lg p-4 space-y-3 animate-in fade-in slide-in-from-right-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <Sparkles className="w-4 h-4" /> NPC Suggestion
                </div>
                <button
                  onClick={() => dismissSuggestion(i)}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                Triggered by "{s.locationKeyword}" in chat
              </p>
              <div>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-serif font-bold">{s.npc.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {s.npc.race} {s.npc.role}
                  </span>
                  <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">
                    CR {s.npc.challengeRating}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  {s.npc.personality}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  disabled={saveNpc.isPending}
                  onClick={() => acceptSuggestion(s, i)}
                >
                  Add to Library
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => dismissSuggestion(i)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {revealedImage && (
        <Dialog open onOpenChange={(open) => { if (!open) setRevealedImage(null); }}>
          <DialogContent className="sm:max-w-2xl p-0 overflow-hidden">
            <DialogHeader className="p-4 pb-2">
              <DialogTitle className="font-serif">{revealedImage.name}</DialogTitle>
            </DialogHeader>
            <div className="px-4 pb-4">
              <img
                src={resolveAssetUrl(revealedImage.imageUrl)}
                alt={revealedImage.name}
                className="w-full rounded-lg object-cover max-h-[70vh]"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function AddInitiativeDialog({ sessionId }: { sessionId: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [init, setInit] = useState("");
  const [hp, setHp] = useState("");
  const [ac, setAc] = useState("");
  const [isEnemy, setIsEnemy] = useState(true);

  const addInit = useAddInitiativeEntry();
  const queryClient = useQueryClient();

  const handleAdd = () => {
    if (!name || !init) return;
    addInit.mutate({
      sessionId,
      data: {
        name,
        initiative: parseInt(init),
        currentHp: hp ? parseInt(hp) : undefined,
        maxHp: hp ? parseInt(hp) : undefined,
        armorClass: ac ? parseInt(ac) : undefined,
        isEnemy
      }
    }, {
      onSuccess: () => {
        setOpen(false);
        setName("");
        setInit("");
        setHp("");
        setAc("");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-1"><Plus className="w-4 h-4"/> Add</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Combatant</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label className="text-right">Name</Label>
            <Input className="col-span-3" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label className="text-right">Initiative</Label>
            <Input type="number" className="col-span-3" value={init} onChange={e => setInit(e.target.value)} />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label className="text-right">HP (Opt)</Label>
            <Input type="number" className="col-span-3" value={hp} onChange={e => setHp(e.target.value)} />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label className="text-right">AC (Opt)</Label>
            <Input type="number" className="col-span-3" value={ac} onChange={e => setAc(e.target.value)} />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label className="text-right">Is Enemy</Label>
            <Checkbox className="col-span-3" checked={isEnemy} onCheckedChange={(c) => setIsEnemy(!!c)} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleAdd} disabled={!name || !init || addInit.isPending}>Add</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}