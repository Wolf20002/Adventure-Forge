import { Link } from "wouter";
import { Plus, Search, Maximize2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PortraitLightbox } from "@/components/portrait-lightbox";
import { resolveAssetUrl } from "@/components/map/use-html-image";
import { useListCharacters, useDeleteCharacter, getListCharactersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

export function CharactersPage() {
  const { data: characters, isLoading } = useListCharacters();
  const [search, setSearch] = useState("");
  const [viewerPortrait, setViewerPortrait] = useState<{ url: string; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const deleteCharacter = useDeleteCharacter();

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteCharacter.mutate({ characterId: deleteTarget.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCharactersQueryKey() });
        toast({ title: "Character Deleted", description: `"${deleteTarget.name}" has been permanently removed.` });
        setDeleteTarget(null);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Failed to delete", description: err.message });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="p-8 animate-pulse flex flex-col gap-8 max-w-7xl mx-auto">
        <div className="h-10 bg-muted w-1/4 rounded-lg"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-32 bg-muted rounded-xl"></div>
          <div className="h-32 bg-muted rounded-xl"></div>
          <div className="h-32 bg-muted rounded-xl"></div>
        </div>
      </div>
    );
  }

  const filtered = characters?.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || c.className.toLowerCase().includes(search.toLowerCase())) || [];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold font-serif tracking-tight text-foreground">Characters</h1>
          <p className="text-muted-foreground mt-1">Manage your heroes across all campaigns.</p>
        </div>
        <Link href="/characters/new">
          <Button className="gap-2">
            <Plus className="w-4 h-4" /> Create Character
          </Button>
        </Link>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input 
          placeholder="Search characters..." 
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-20 bg-muted/20 rounded-xl border border-dashed border-border">
          <h3 className="text-lg font-medium text-foreground">No characters found</h3>
          <p className="text-muted-foreground mb-4">You don't have any characters matching your search.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map(char => (
            <Link key={char.id} href={`/characters/${char.id}`}>
              <Card className="hover-elevate cursor-pointer transition-colors hover:border-primary/50 group h-full flex flex-col">
                <CardHeader className="flex flex-row items-center gap-4 space-y-0 pb-4">
                  {char.portraitUrl ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setViewerPortrait({ url: char.portraitUrl!, name: char.name });
                      }}
                      title="View portrait"
                      className="group/portrait w-16 h-16 rounded-lg bg-muted overflow-hidden flex-shrink-0 border border-border relative"
                    >
                      <img src={resolveAssetUrl(char.portraitUrl)} alt={char.name} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/portrait:opacity-100 transition-opacity flex items-center justify-center">
                        <Maximize2 className="w-4 h-4 text-white" />
                      </div>
                    </button>
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-muted overflow-hidden flex-shrink-0 border border-border">
                      <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-bold text-xl">
                        {char.name.charAt(0)}
                      </div>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <CardTitle className="truncate group-hover:text-primary transition-colors text-xl font-serif">{char.name}</CardTitle>
                    <CardDescription className="truncate mt-1">Level {char.level} {char.race} {char.className}</CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${char.name}`}
                    title="Delete character"
                    className="w-7 h-7 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDeleteTarget({ id: char.id, name: char.name });
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </CardHeader>
                <CardContent className="flex-1 bg-muted/10 pt-4 rounded-b-xl border-t border-border mt-auto">
                  <div className="grid grid-cols-3 gap-2 text-center text-sm">
                    <div>
                      <div className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">HP</div>
                      <div className="font-medium">{char.currentHp}/{char.maxHp}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">AC</div>
                      <div className="font-medium">{char.derived.armorClass}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">Init</div>
                      <div className="font-medium">{char.derived.initiative >= 0 ? `+${char.derived.initiative}` : char.derived.initiative}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <PortraitLightbox
        open={!!viewerPortrait}
        onOpenChange={(open) => {
          if (!open) setViewerPortrait(null);
        }}
        src={viewerPortrait?.url}
        alt={viewerPortrait?.name ?? "Character portrait"}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleteCharacter.isPending) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this character?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.name}" and all of their inventory will be permanently
              deleted. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteCharacter.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={deleteCharacter.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteCharacter.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}