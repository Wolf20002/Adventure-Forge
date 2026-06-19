import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Plus, Users, ChevronRight, Trash2, Maximize2, X } from "lucide-react";
import { D20Icon } from "@/components/icons/d20-icon";
import { format } from "date-fns";
import { useFavorites } from "@/lib/use-favorites";
import type { FavoriteType } from "@workspace/api-client-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useGetDashboard, useCreateSession, useJoinSession, useDeleteSession, getGetDashboardQueryKey } from "@workspace/api-client-react";
import { AssetImage } from "@/components/asset-image";
import { PortraitLightbox } from "@/components/portrait-lightbox";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export function AppPortal() {
  const { data: dashboard, isLoading } = useGetDashboard();
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createSession = useCreateSession();
  const joinSession = useJoinSession();
  const deleteSession = useDeleteSession();

  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [inviteCode, setInviteCode] = useState("");
  const [isJoinOpen, setIsJoinOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [viewerPortrait, setViewerPortrait] = useState<{ url: string; name: string } | null>(null);

  const handleCreate = async () => {
    if (!createName) return;
    createSession.mutate({ data: { name: createName, description: createDesc } }, {
      onSuccess: (session) => {
        setIsCreateOpen(false);
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        toast({ title: "Session Created", description: "Your new campaign awaits." });
        setLocation(`/sessions/${session.id}`);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Failed to create", description: err.message });
      }
    });
  };

  const handleJoin = async () => {
    if (!inviteCode) return;
    joinSession.mutate({ data: { inviteCode } }, {
      onSuccess: (session) => {
        setIsJoinOpen(false);
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        toast({ title: "Session Joined", description: `Welcome to ${session.name}` });
        setLocation(`/sessions/${session.id}`);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Failed to join", description: err.message });
      }
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteSession.mutate({ sessionId: deleteTarget.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        toast({ title: "Session Deleted", description: `"${deleteTarget.name}" has been permanently removed.` });
        setDeleteTarget(null);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Failed to delete", description: err.message });
      }
    });
  };

  if (isLoading || !dashboard) {
    return (
      <div className="p-8 animate-pulse flex flex-col gap-8">
        <div className="h-12 bg-muted w-1/3 rounded-lg"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-32 bg-muted rounded-xl"></div>
          <div className="h-32 bg-muted rounded-xl"></div>
          <div className="h-32 bg-muted rounded-xl"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold font-serif tracking-tight text-foreground">Portal</h1>
          <p className="text-muted-foreground mt-1">Overview of your realms and characters.</p>
        </div>
        <div className="flex gap-3">
          <Dialog open={isJoinOpen} onOpenChange={setIsJoinOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary" className="gap-2">
                <Users className="w-4 h-4" /> Join Session
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Join a Session</DialogTitle>
                <DialogDescription>Enter the invite code from your Dungeon Master.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="invite">Invite Code</Label>
                  <Input id="invite" placeholder="e.g. REALM-1234" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsJoinOpen(false)}>Cancel</Button>
                <Button onClick={handleJoin} disabled={!inviteCode || joinSession.isPending}>
                  {joinSession.isPending ? "Joining..." : "Join"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" /> New Session
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create a Session</DialogTitle>
                <DialogDescription>Start a new campaign as the Dungeon Master.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Campaign Name</Label>
                  <Input id="name" placeholder="Curse of Strahd" value={createName} onChange={(e) => setCreateName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="desc">Description (Optional)</Label>
                  <Input id="desc" placeholder="A grim tale in Barovia..." value={createDesc} onChange={(e) => setCreateDesc(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                <Button onClick={handleCreate} disabled={!createName || createSession.isPending}>
                  {createSession.isPending ? "Creating..." : "Create"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-primary/5 border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-medium text-primary flex justify-between">
              Sessions
              <D20Icon className="w-5 h-5 opacity-50" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{dashboard.sessionCount}</div>
            <p className="text-sm text-muted-foreground mt-1">{dashboard.dmSessionCount} as DM</p>
          </CardContent>
        </Card>
        <Card className="bg-sidebar border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-medium text-foreground flex justify-between">
              Characters
              <Users className="w-5 h-5 opacity-50" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{dashboard.characterCount}</div>
            <p className="text-sm text-muted-foreground mt-1">Active heroes</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="sessions" className="w-full">
        <TabsList className="grid w-[600px] max-w-full grid-cols-3">
          <TabsTrigger value="sessions">Recent Sessions</TabsTrigger>
          <TabsTrigger value="characters">Characters</TabsTrigger>
          <TabsTrigger value="favorites">Favorites</TabsTrigger>
        </TabsList>
        <TabsContent value="sessions" className="mt-6">
          {dashboard.recentSessions.length === 0 ? (
            <div className="text-center py-12 bg-muted/30 rounded-xl border border-dashed border-border">
              <D20Icon className="w-12 h-12 mx-auto text-muted-foreground opacity-50 mb-4" />
              <h3 className="text-lg font-medium text-foreground">No sessions yet</h3>
              <p className="text-muted-foreground">Create a session or join an existing one.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {dashboard.recentSessions.map((session) => (
                <Link key={session.id} href={`/sessions/${session.id}`}>
                  <Card className="hover-elevate cursor-pointer transition-colors hover:border-primary/50 group h-full flex flex-col">
                    <CardHeader>
                      <CardTitle className="flex justify-between items-start gap-2 group-hover:text-primary transition-colors">
                        <span className="truncate">{session.name}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          {session.role === 'dm' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete ${session.name}`}
                              className="w-7 h-7 -mt-1 text-muted-foreground hover:text-destructive"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setDeleteTarget({ id: session.id, name: session.name });
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                          <ChevronRight className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-10px] group-hover:translate-x-0" />
                        </div>
                      </CardTitle>
                      <CardDescription className="line-clamp-1">{session.description || "No description"}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <div className="flex gap-2 items-center text-sm">
                        <span className={`px-2 py-1 rounded-md text-xs font-medium ${session.role === 'dm' ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                          {session.role === 'dm' ? 'DM' : 'Player'}
                        </span>
                        <span className="text-muted-foreground">•</span>
                        <span className="text-muted-foreground">{session.memberCount} members</span>
                      </div>
                    </CardContent>
                    <CardFooter className="pt-0 text-xs text-muted-foreground">
                      Created {format(new Date(session.createdAt), "MMM d, yyyy")}
                    </CardFooter>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="characters" className="mt-6">
          {dashboard.characters.length === 0 ? (
            <div className="text-center py-12 bg-muted/30 rounded-xl border border-dashed border-border">
              <Users className="w-12 h-12 mx-auto text-muted-foreground opacity-50 mb-4" />
              <h3 className="text-lg font-medium text-foreground">No characters yet</h3>
              <p className="text-muted-foreground mb-4">Create your first hero to join a campaign.</p>
              <Link href="/characters/new">
                <Button>Create Character</Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {dashboard.characters.map((char) => (
                <Link key={char.id} href={`/characters/${char.id}`}>
                  <Card className="hover-elevate cursor-pointer transition-colors hover:border-primary/50 group h-full flex flex-col">
                    <CardHeader className="flex flex-row items-center gap-4 space-y-0">
                      {char.portraitUrl ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setViewerPortrait({ url: char.portraitUrl!, name: char.name });
                          }}
                          title="View portrait"
                          className="group/portrait w-12 h-12 rounded-full bg-muted overflow-hidden flex-shrink-0 border border-border relative"
                        >
                          <AssetImage src={char.portraitUrl} alt={char.name} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/portrait:opacity-100 transition-opacity flex items-center justify-center">
                            <Maximize2 className="w-4 h-4 text-white" />
                          </div>
                        </button>
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-muted overflow-hidden flex-shrink-0 border border-border">
                          <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-bold">
                            {char.name.charAt(0)}
                          </div>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <CardTitle className="truncate group-hover:text-primary transition-colors">{char.name}</CardTitle>
                        <CardDescription className="truncate">Lvl {char.level} {char.race} {char.className}</CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>HP: {char.currentHp}/{char.maxHp}</span>
                        <span>AC: {char.derived.armorClass}</span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="favorites" className="mt-6">
          <FavoritesTab />
        </TabsContent>
      </Tabs>

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleteSession.isPending) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this session?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.name}" and all of its chat history, initiative order, and
              member list will be permanently deleted. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteSession.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={deleteSession.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteSession.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PortraitLightbox
        open={!!viewerPortrait}
        onOpenChange={(open) => {
          if (!open) setViewerPortrait(null);
        }}
        src={viewerPortrait?.url}
        alt={viewerPortrait?.name ?? "Character portrait"}
      />
    </div>
  );
}

const TYPE_TO_SECTION: Record<Exclude<FavoriteType, "compendium">, string> = {
  npc: "npc",
  encounter: "encounter",
  hook: "hooks",
  settlement: "settlement",
  map: "map",
  treasure: "treasure",
  trap: "traps",
  table: "tables",
  quest: "quests",
  puzzle: "puzzles",
};

function favoriteHref(fav: {
  type: FavoriteType;
  refId: string;
  category?: string | null;
}): string {
  if (fav.type === "compendium") {
    const params = new URLSearchParams();
    if (fav.category) params.set("category", fav.category);
    params.set("entry", fav.refId);
    return `/compendium?${params.toString()}`;
  }
  return `/dm-tools?section=${TYPE_TO_SECTION[fav.type]}`;
}

function FavoritesTab() {
  const { favorites, isLoading, toggle } = useFavorites();

  if (isLoading) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Loading favorites...
      </div>
    );
  }

  if (favorites.length === 0) {
    return (
      <div className="text-center py-12 bg-muted/30 rounded-xl border border-dashed border-border">
        <D20Icon className="w-12 h-12 mx-auto text-muted-foreground opacity-50 mb-4" />
        <h3 className="text-lg font-medium text-foreground">No favorites yet</h3>
        <p className="text-muted-foreground">
          Tap the d20 on any library item or compendium entry to save it here.
        </p>
      </div>
    );
  }

  const groups = new Map<string, typeof favorites>();
  for (const fav of favorites) {
    const list = groups.get(fav.kind) ?? [];
    list.push(fav);
    groups.set(fav.kind, list);
  }
  const sortedKinds = Array.from(groups.keys()).sort((a, b) =>
    a.localeCompare(b),
  );

  return (
    <div className="space-y-8">
      {sortedKinds.map((kind) => (
        <div key={kind}>
          <h3 className="text-lg font-serif font-semibold mb-3 text-foreground">
            {kind}
            <span className="text-muted-foreground font-sans font-normal text-sm ml-2">
              ({groups.get(kind)!.length})
            </span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups.get(kind)!.map((fav) => (
              <Link key={fav.id} href={favoriteHref(fav)}>
                <Card className="hover-elevate cursor-pointer transition-colors hover:border-primary/50 group h-full">
                  <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                    <div className="min-w-0">
                      <CardTitle className="truncate group-hover:text-primary transition-colors">
                        {fav.name}
                      </CardTitle>
                      <CardDescription className="truncate">
                        {fav.kind}
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${fav.name} from favorites`}
                      title="Remove from favorites"
                      className="w-7 h-7 -mt-1 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggle({
                          type: fav.type,
                          refId: fav.refId,
                          category: fav.category,
                          name: fav.name,
                        });
                      }}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}