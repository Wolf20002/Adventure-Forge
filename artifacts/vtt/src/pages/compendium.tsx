import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Plus, Upload, Trash2, BookOpen, Loader2 } from "lucide-react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import {
  listCompendium,
  useGetCompendiumFacets,
  useGetCompendiumCount,
  useCreateCompendiumEntry,
  useDeleteCompendiumEntry,
  useGenerateCompendiumEntryImage,
  useImportCompendium,
  getListCompendiumQueryKey,
  getGetCompendiumCountQueryKey,
  getGetCompendiumFacetsQueryKey,
  type CompendiumEntry,
  type ListCompendiumParams,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { EntryDetail } from "@/components/compendium/entry-detail";
import { FavoriteToggle } from "@/components/favorite-toggle";
import { useSearch } from "wouter";
import { getCompendiumEntry } from "@workspace/api-client-react";

type CategoryKey =
  | "spells"
  | "monsters"
  | "magic-items"
  | "equipment"
  | "feats"
  | "conditions"
  | "damage-types"
  | "races"
  | "subraces"
  | "classes"
  | "subclasses"
  | "backgrounds";

const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: "spells", label: "Spells" },
  { key: "monsters", label: "Monsters" },
  { key: "magic-items", label: "Magic Items" },
  { key: "equipment", label: "Equipment" },
  { key: "races", label: "Races" },
  { key: "subraces", label: "Subraces" },
  { key: "classes", label: "Classes" },
  { key: "subclasses", label: "Subclasses" },
  { key: "backgrounds", label: "Backgrounds" },
  { key: "feats", label: "Feats" },
  { key: "conditions", label: "Conditions" },
  { key: "damage-types", label: "Damage Types" },
];

const ALL = "__all__";
const PAGE_SIZE = 60;

function entryKey(e: CompendiumEntry): string {
  return `${e.source}:${e.id}`;
}

export function CompendiumPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<CategoryKey>("spells");
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<string>(ALL);
  const [school, setSchool] = useState<string>(ALL);
  const [className, setClassName] = useState<string>(ALL);
  const [cr, setCr] = useState<string>(ALL);
  const [monsterType, setMonsterType] = useState<string>(ALL);
  const [rarity, setRarity] = useState<string>(ALL);
  const [source, setSource] = useState<string>(ALL);
  const [selected, setSelected] = useState<CompendiumEntry | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchParams = useSearch();

  useEffect(() => {
    const sp = new URLSearchParams(searchParams);
    const cat = sp.get("category");
    const entryId = sp.get("entry");
    if (cat && CATEGORIES.some((c) => c.key === cat)) {
      setCategory(cat as CategoryKey);
    }
    if (cat && entryId) {
      getCompendiumEntry(cat, entryId)
        .then((entry) => setSelected(entry))
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function resetFilters() {
    setSearch("");
    setLevel(ALL);
    setSchool(ALL);
    setClassName(ALL);
    setCr(ALL);
    setMonsterType(ALL);
    setRarity(ALL);
    setSource(ALL);
  }

  const params: ListCompendiumParams = useMemo(() => {
    const p: ListCompendiumParams = {};
    if (search.trim()) p.search = search.trim();
    if (source !== ALL) p.source = source as ListCompendiumParams["source"];
    if (category === "spells") {
      if (level !== ALL) p.level = Number(level);
      if (school !== ALL) p.school = school;
      if (className !== ALL) p.className = className;
    }
    if (category === "monsters") {
      if (cr !== ALL) p.challengeRating = Number(cr);
      if (monsterType !== ALL) p.monsterType = monsterType;
    }
    if (category === "magic-items" && rarity !== ALL) p.rarity = rarity;
    return p;
  }, [search, source, category, level, school, className, cr, monsterType, rarity]);

  const {
    data: pages,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: [...getListCompendiumQueryKey(category, params), "infinite"],
    queryFn: ({ pageParam }) =>
      listCompendium(category, {
        ...params,
        limit: PAGE_SIZE,
        offset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length < PAGE_SIZE
        ? undefined
        : allPages.length * PAGE_SIZE,
  });
  const { data: facets } = useGetCompendiumFacets(category);
  const { data: countData } = useGetCompendiumCount(category, params);

  const loadMoreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (observed) => {
        if (observed[0]?.isIntersecting && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const importMutation = useImportCompendium();
  const deleteMutation = useDeleteCompendiumEntry();
  const imageMutation = useGenerateCompendiumEntryImage();

  function invalidateCategory() {
    queryClient.invalidateQueries({
      queryKey: getListCompendiumQueryKey(category),
    });
    queryClient.invalidateQueries({
      queryKey: getGetCompendiumCountQueryKey(category),
    });
    queryClient.invalidateQueries({
      queryKey: getGetCompendiumFacetsQueryKey(category),
    });
  }

  function handleImportFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed) ? parsed : parsed.entries;
        if (!Array.isArray(list)) {
          throw new Error("Expected an array of entries or { entries: [...] }");
        }
        const normalized = list.map((item) => ({
          category: item.category ?? category,
          ...item,
        }));
        importMutation.mutate(
          { data: { entries: normalized } },
          {
            onSuccess: (result) => {
              invalidateCategory();
              const errs = result.errors.length
                ? ` ${result.errors.length} skipped.`
                : "";
              toast({
                title: "Import complete",
                description: `Imported ${result.imported} entries.${errs}`,
              });
            },
            onError: (err) =>
              toast({
                variant: "destructive",
                title: "Import failed",
                description: (err as Error).message,
              }),
          },
        );
      } catch (err) {
        toast({
          variant: "destructive",
          title: "Invalid JSON file",
          description: (err as Error).message,
        });
      }
    };
    reader.readAsText(file);
  }

  function handleDelete(entry: CompendiumEntry) {
    deleteMutation.mutate(
      { category, entryId: entry.id },
      {
        onSuccess: () => {
          invalidateCategory();
          setSelected(null);
          toast({ title: "Deleted", description: `${entry.name} removed.` });
        },
        onError: (err) =>
          toast({
            variant: "destructive",
            title: "Delete failed",
            description: (err as Error).message,
          }),
      },
    );
  }

  const list = useMemo(() => pages?.pages.flat() ?? [], [pages]);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold font-serif tracking-tight flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-primary" />
            Compendium
          </h1>
          <p className="text-muted-foreground mt-1">
            The complete SRD 5.1 rules library, plus your own homebrew.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportFile(file);
              e.target.value = "";
            }}
          />
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => fileInputRef.current?.click()}
            disabled={importMutation.isPending}
          >
            <Upload className="w-4 h-4" /> Import JSON
          </Button>
          <Button className="gap-2" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> Add Homebrew
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <Button
            key={c.key}
            size="sm"
            variant={category === c.key ? "default" : "outline"}
            onClick={() => {
              setCategory(c.key);
              resetFilters();
              setSelected(null);
            }}
          >
            {c.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={source} onValueChange={setSource}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All sources</SelectItem>
            <SelectItem value="official">Official</SelectItem>
            <SelectItem value="srd">SRD</SelectItem>
            <SelectItem value="original">Original</SelectItem>
            <SelectItem value="homebrew">Homebrew</SelectItem>
          </SelectContent>
        </Select>

        {category === "spells" && (
          <>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All levels</SelectItem>
                {(facets?.levels ?? []).map((l) => (
                  <SelectItem key={l} value={String(l)}>
                    {l === 0 ? "Cantrip" : `Level ${l}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={school} onValueChange={setSchool}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="School" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All schools</SelectItem>
                {(facets?.schools ?? []).map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={className} onValueChange={setClassName}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All classes</SelectItem>
                {(facets?.classes ?? []).map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}

        {category === "monsters" && (
          <>
            <Select value={cr} onValueChange={setCr}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="CR" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All CR</SelectItem>
                {(facets?.challengeRatings ?? []).map((c) => (
                  <SelectItem key={c} value={String(c)}>
                    CR {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={monsterType} onValueChange={setMonsterType}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All types</SelectItem>
                {(facets?.monsterTypes ?? []).map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}

        {category === "magic-items" && (
          <Select value={rarity} onValueChange={setRarity}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Rarity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All rarities</SelectItem>
              {(facets?.rarities ?? []).map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="text-center py-20 bg-muted/20 rounded-xl border border-dashed border-border">
          <h3 className="text-lg font-medium">No entries found</h3>
          <p className="text-muted-foreground">
            Try adjusting your search or filters.
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {countData === undefined
              ? `${list.length}${hasNextPage ? "+" : ""}`
              : countData.total < 10
                ? `${countData.total}`
                : `${Math.floor(countData.total / 10) * 10}+`}{" "}
            entries
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {list.map((entry) => (
              <Card
                key={entryKey(entry)}
                className="hover-elevate cursor-pointer transition-colors hover:border-primary/50 h-full"
                onClick={() => setSelected(entry)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg font-serif leading-tight">
                      {entry.name}
                    </CardTitle>
                    <div className="flex items-center gap-1 shrink-0">
                      {entry.source === "homebrew" && (
                        <Badge variant="default">Homebrew</Badge>
                      )}
                      {entry.source === "original" && (
                        <Badge variant="secondary">Original</Badge>
                      )}
                      <FavoriteToggle
                        type="compendium"
                        category={category}
                        refId={entry.id}
                        name={entry.name}
                      />
                    </div>
                  </div>
                  {entry.summary && (
                    <CardDescription className="line-clamp-2">
                      {entry.summary}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1.5 pt-0">
                  {typeof entry.level === "number" && (
                    <Badge variant="outline">
                      {entry.level === 0 ? "Cantrip" : `Lvl ${entry.level}`}
                    </Badge>
                  )}
                  {entry.school && (
                    <Badge variant="outline">{entry.school}</Badge>
                  )}
                  {entry.monsterType && (
                    <Badge variant="outline">{entry.monsterType}</Badge>
                  )}
                  {typeof entry.challengeRating === "number" && (
                    <Badge variant="outline">CR {entry.challengeRating}</Badge>
                  )}
                  {entry.rarity && (
                    <Badge variant="outline">{entry.rarity}</Badge>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
          {hasNextPage && (
            <div
              ref={loadMoreRef}
              className="flex justify-center py-8 text-muted-foreground"
            >
              {isFetchingNextPage && (
                <Loader2 className="w-5 h-5 animate-spin" />
              )}
            </div>
          )}
        </>
      )}

      <Dialog
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex items-start justify-between gap-2">
                  <DialogTitle className="text-2xl font-serif">
                    {selected.name}
                  </DialogTitle>
                  <FavoriteToggle
                    type="compendium"
                    category={category}
                    refId={selected.id}
                    name={selected.name}
                    className="shrink-0 mr-6"
                  />
                </div>
                {selected.summary && (
                  <DialogDescription>{selected.summary}</DialogDescription>
                )}
              </DialogHeader>
              <ScrollArea className="flex-1 pr-4 -mr-4">
                <EntryDetail
                  entry={selected}
                  art={
                    selected.category === "magic-items" ||
                    selected.category === "equipment"
                      ? {
                          url:
                            ((selected.data as Record<string, unknown>)
                              ?.imageUrl as string | undefined) ?? null,
                          pending: imageMutation.isPending,
                          onGenerate: () =>
                            imageMutation.mutate(
                              {
                                category: selected.category,
                                entryId: selected.id,
                                data: {},
                              },
                              {
                                onSuccess: (updated) => {
                                  setSelected(updated);
                                  invalidateCategory();
                                },
                                onError: (err) =>
                                  toast({
                                    variant: "destructive",
                                    title: "Could not generate art",
                                    description: (err as Error).message,
                                  }),
                              },
                            ),
                        }
                      : undefined
                  }
                />
              </ScrollArea>
              {selected.isOwner && (
                <DialogFooter>
                  <Button
                    variant="destructive"
                    className="gap-2"
                    onClick={() => handleDelete(selected)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="w-4 h-4" /> Delete
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <CreateHomebrewDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        category={category}
        onCreated={invalidateCategory}
      />
    </div>
  );
}

function CreateHomebrewDialog({
  open,
  onOpenChange,
  category,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: CategoryKey;
  onCreated: () => void;
}) {
  const { toast } = useToast();
  const createMutation = useCreateCompendiumEntry();
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");

  function reset() {
    setName("");
    setSummary("");
    setDescription("");
  }

  function handleSubmit() {
    if (!name.trim()) {
      toast({
        variant: "destructive",
        title: "Name required",
        description: "Please enter a name for your homebrew entry.",
      });
      return;
    }
    const data: Record<string, unknown> = {};
    if (description.trim()) {
      data.desc = description.split("\n").filter((l) => l.trim().length > 0);
    }
    createMutation.mutate(
      {
        category,
        data: {
          name: name.trim(),
          summary: summary.trim() || null,
          data,
        },
      },
      {
        onSuccess: (entry) => {
          onCreated();
          onOpenChange(false);
          reset();
          toast({
            title: "Created",
            description: `${entry.name} added to your homebrew.`,
          });
        },
        onError: (err) =>
          toast({
            variant: "destructive",
            title: "Create failed",
            description: (err as Error).message,
          }),
      },
    );
  }

  const label =
    CATEGORIES.find((c) => c.key === category)?.label ?? category;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Homebrew {label}</DialogTitle>
          <DialogDescription>
            Create a custom entry in the {label.toLowerCase()} category. For
            richer data, use bulk JSON import.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="hb-name">Name</Label>
            <Input
              id="hb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Entry name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hb-summary">Summary</Label>
            <Input
              id="hb-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Short one-line summary"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hb-desc">Description</Label>
            <Textarea
              id="hb-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Full description. One paragraph per line."
              rows={6}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createMutation.isPending}>
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
