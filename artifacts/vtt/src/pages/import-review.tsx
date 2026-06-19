import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  X,
  AlertTriangle,
  Loader2,
  CheckCheck,
  Pencil,
  PackageCheck,
  CopyX,
} from "lucide-react";
import {
  useGetImportJob,
  useListImportCandidates,
  useUpdateImportCandidate,
  useBulkUpdateImportCandidates,
  useCommitImportJob,
  getListImportCandidatesQueryKey,
  getGetImportJobQueryKey,
  type ImportCandidate,
  type CompendiumEntry,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { EntryDetail } from "@/components/compendium/entry-detail";

const COMPENDIUM_TYPES = new Set([
  "spells",
  "monsters",
  "magic-items",
  "equipment",
  "feats",
  "conditions",
  "damage-types",
  "races",
  "subraces",
  "classes",
  "subclasses",
  "backgrounds",
]);

const TYPE_LABELS: Record<string, string> = {
  spells: "Spells",
  monsters: "Monsters",
  "magic-items": "Magic Items",
  equipment: "Equipment",
  feats: "Feats",
  conditions: "Conditions",
  "damage-types": "Damage Types",
  races: "Races",
  subraces: "Subraces",
  classes: "Classes",
  subclasses: "Subclasses",
  backgrounds: "Backgrounds",
  npc: "NPCs",
  hook: "Adventure Hooks",
};

function labelFor(type: string): string {
  return TYPE_LABELS[type] ?? type;
}

export function ImportReviewPage({ jobId }: { jobId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ImportCandidate | null>(null);

  const jobQuery = useGetImportJob(jobId, {
    query: {
      queryKey: getGetImportJobQueryKey(jobId),
      refetchInterval: (query) => {
        const status = query.state.data?.status;
        return status === "pending" || status === "processing" ? 2000 : false;
      },
    },
  });
  const candidatesQuery = useListImportCandidates(jobId, undefined, {
    query: {
      queryKey: getListImportCandidatesQueryKey(jobId),
      refetchInterval: () => {
        const status = jobQuery.data?.status;
        return status === "pending" || status === "processing" ? 2000 : false;
      },
    },
  });
  const candidates = useMemo(
    () => candidatesQuery.data ?? [],
    [candidatesQuery.data],
  );

  function invalidate() {
    queryClient.invalidateQueries({
      queryKey: getListImportCandidatesQueryKey(jobId),
    });
    queryClient.invalidateQueries({ queryKey: getGetImportJobQueryKey(jobId) });
  }

  const bulkUpdate = useBulkUpdateImportCandidates({
    mutation: { onSuccess: invalidate },
  });
  const updateCandidate = useUpdateImportCandidate({
    mutation: {
      onSuccess: () => {
        invalidate();
        setEditing(null);
      },
      onError: (err) =>
        toast({
          title: "Could not save",
          description: err instanceof Error ? err.message : "Please try again.",
          variant: "destructive",
        }),
    },
  });

  const commit = useCommitImportJob({
    mutation: {
      onSuccess: (result) => {
        invalidate();
        // Imported entries may now appear across the compendium.
        queryClient.invalidateQueries({
          predicate: (q) =>
            typeof q.queryKey[0] === "string" &&
            (q.queryKey[0] as string).startsWith("/api/compendium/"),
        });
        toast({
          title: "Committed to your compendium",
          description:
            result.errors.length > 0
              ? `${result.committed} added, ${result.errors.length} failed.`
              : `${result.committed} entries are now live.`,
        });
      },
      onError: (err) =>
        toast({
          title: "Commit failed",
          description: err instanceof Error ? err.message : "Please try again.",
          variant: "destructive",
        }),
    },
  });

  const grouped = useMemo(() => {
    const map = new Map<string, ImportCandidate[]>();
    for (const c of candidates) {
      const list = map.get(c.type) ?? [];
      list.push(c);
      map.set(c.type, list);
    }
    return [...map.entries()].sort((a, b) =>
      labelFor(a[0]).localeCompare(labelFor(b[0])),
    );
  }, [candidates]);

  const pending = candidates.filter((c) => c.status === "pending");
  const approved = candidates.filter((c) => c.status === "approved");
  const committedCount = candidates.filter(
    (c) => c.status === "committed",
  ).length;
  // Exact duplicates are auto-rejected at import with the matched entry recorded
  // in `duplicateOf` (possible-duplicate flags leave it null).
  const autoSkippedCount = candidates.filter((c) => c.duplicateOf).length;

  function setStatus(c: ImportCandidate, status: "approved" | "rejected") {
    updateCandidate.mutate({ candidateId: c.id, data: { status } });
  }

  function bulk(status: "approved" | "rejected", type?: string) {
    // "Approve all" only sweeps in pending entries — auto-skipped exact
    // duplicates (and anything the DM rejected) stay out unless restored
    // individually.
    if (status === "approved") {
      const ids = candidates
        .filter((c) => c.status === "pending" && (!type || c.type === type))
        .map((c) => c.id);
      if (ids.length === 0) return;
      bulkUpdate.mutate({ jobId, data: { status, ids } });
      return;
    }
    bulkUpdate.mutate({ jobId, data: { status, type } });
  }

  const job = jobQuery.data;
  const isProcessing =
    job?.status === "pending" || job?.status === "processing";

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/import"
            className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to imports
          </Link>
          <h1 className="text-3xl font-bold font-serif tracking-tight mt-2">
            Review imported content
          </h1>
          <p className="text-muted-foreground mt-1">
            Approve the entries you want, then commit them. Nothing is added to
            your compendium until you commit.
          </p>
        </div>
      </div>

      {isProcessing && (
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            <div>
              <p className="text-sm font-medium">{job?.message}</p>
              {job?.currentFile && (
                <p className="text-xs text-muted-foreground">
                  {job.currentFile}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {!isProcessing && candidates.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            No content was extracted from these files.
          </CardContent>
        </Card>
      )}

      {candidates.length > 0 && (
        <div className="sticky top-0 z-10 -mx-2 px-2 py-3 bg-background/80 backdrop-blur border-b border-border flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{pending.length} pending</Badge>
          <Badge variant="default">{approved.length} approved</Badge>
          {committedCount > 0 && (
            <Badge variant="outline">{committedCount} committed</Badge>
          )}
          {autoSkippedCount > 0 && (
            <Badge variant="outline" className="gap-1">
              <CopyX className="w-3 h-3" />
              {autoSkippedCount} exact{" "}
              {autoSkippedCount === 1 ? "duplicate" : "duplicates"} auto-skipped
            </Badge>
          )}
          <div className="flex-1" />
          <Button
            size="sm"
            variant="outline"
            onClick={() => bulk("approved")}
            disabled={bulkUpdate.isPending || pending.length === 0}
          >
            <CheckCheck className="w-4 h-4 mr-1" />
            Approve all
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => bulk("rejected")}
            disabled={bulkUpdate.isPending || pending.length === 0}
          >
            <X className="w-4 h-4 mr-1" />
            Reject all
          </Button>
          <Button
            size="sm"
            onClick={() => commit.mutate({ jobId })}
            disabled={commit.isPending || approved.length === 0}
          >
            {commit.isPending ? (
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <PackageCheck className="w-4 h-4 mr-1" />
            )}
            Commit {approved.length > 0 ? `${approved.length} ` : ""}approved
          </Button>
        </div>
      )}

      {grouped.map(([type, list]) => (
        <div key={type} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold font-serif flex items-center gap-2">
              {labelFor(type)}
              <Badge variant="outline">{list.length}</Badge>
            </h2>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => bulk("approved", type)}
                disabled={bulkUpdate.isPending}
              >
                Approve all
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => bulk("rejected", type)}
                disabled={bulkUpdate.isPending}
              >
                Reject all
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((c) => (
              <CandidateCard
                key={c.id}
                candidate={c}
                onApprove={() => setStatus(c, "approved")}
                onReject={() => setStatus(c, "rejected")}
                onEdit={() => setEditing(c)}
                busy={updateCandidate.isPending}
              />
            ))}
          </div>
        </div>
      ))}

      {editing && (
        <EditDialog
          key={editing.id}
          candidate={editing}
          onClose={() => setEditing(null)}
          onSave={(name, summary) =>
            updateCandidate.mutate({
              candidateId: editing.id,
              data: { name, summary },
            })
          }
          saving={updateCandidate.isPending}
        />
      )}
    </div>
  );
}

function CandidateCard({
  candidate,
  onApprove,
  onReject,
  onEdit,
  busy,
}: {
  candidate: ImportCandidate;
  onApprove: () => void;
  onReject: () => void;
  onEdit: () => void;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false);
  const committed = candidate.status === "committed";
  const statusBadge =
    candidate.status === "approved" ? (
      <Badge variant="default">Approved</Badge>
    ) : candidate.status === "rejected" ? (
      <Badge variant="secondary">Rejected</Badge>
    ) : committed ? (
      <Badge variant="outline">Committed</Badge>
    ) : null;

  return (
    <Card
      className={
        candidate.status === "rejected" ? "opacity-60 border-dashed" : ""
      }
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base leading-tight">
            {candidate.name}
          </CardTitle>
          {statusBadge}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {candidate.duplicateOf ? (
            <Badge variant="secondary" className="text-xs gap-1">
              <CopyX className="w-3 h-3" />
              Exact duplicate — skipped
              <span className="font-normal opacity-80">
                (matches &ldquo;{candidate.duplicateOf}&rdquo;)
              </span>
            </Badge>
          ) : candidate.isDuplicate ? (
            <Badge variant="destructive" className="text-xs gap-1">
              <AlertTriangle className="w-3 h-3" />
              Possible duplicate
            </Badge>
          ) : null}
          {candidate.sourceFile && (
            <span className="text-xs text-muted-foreground truncate">
              {candidate.sourceFile}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {candidate.summary && (
          <p className="text-sm text-muted-foreground line-clamp-3">
            {candidate.summary}
          </p>
        )}
        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setOpen(true)}
          >
            Preview
          </Button>
          <Button size="sm" variant="ghost" onClick={onEdit}>
            <Pencil className="w-3.5 h-3.5 mr-1" />
            Edit
          </Button>
          {!committed && (
            <>
              <Button
                size="sm"
                variant={candidate.status === "approved" ? "default" : "outline"}
                onClick={onApprove}
                disabled={busy}
              >
                <Check className="w-3.5 h-3.5 mr-1" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={onReject}
                disabled={busy}
              >
                <X className="w-3.5 h-3.5 mr-1" />
                Reject
              </Button>
            </>
          )}
        </div>
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{candidate.name}</DialogTitle>
            <DialogDescription>{labelFor(candidate.type)}</DialogDescription>
          </DialogHeader>
          <CandidatePreview candidate={candidate} />
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function CandidatePreview({ candidate }: { candidate: ImportCandidate }) {
  if (COMPENDIUM_TYPES.has(candidate.type)) {
    const data = (candidate.data ?? {}) as Record<string, unknown>;
    const num = (v: unknown) => (typeof v === "number" ? v : undefined);
    const str = (v: unknown) => (typeof v === "string" ? v : undefined);
    const entry: CompendiumEntry = {
      id: candidate.id,
      category: candidate.type as CompendiumEntry["category"],
      name: candidate.name,
      source: "homebrew",
      level: num(data.level),
      school: str(data.school),
      classes: Array.isArray(data.classes)
        ? (data.classes as unknown[]).filter(
            (c): c is string => typeof c === "string",
          )
        : undefined,
      challengeRating: num(data.challengeRating),
      monsterType: str(data.monsterType),
      rarity: str(data.rarity),
      summary: candidate.summary || str(data.summary),
      data,
    };
    return <EntryDetail entry={entry} />;
  }
  return <GenericPreview candidate={candidate} />;
}

function GenericPreview({ candidate }: { candidate: ImportCandidate }) {
  const data = (candidate.data ?? {}) as Record<string, unknown>;
  const entries = Object.entries(data).filter(
    ([, v]) => v !== null && v !== undefined && v !== "",
  );
  return (
    <div className="space-y-3 text-sm">
      {candidate.summary && (
        <p className="text-muted-foreground">{candidate.summary}</p>
      )}
      {entries.map(([key, value]) => (
        <div key={key} className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
          </p>
          <p className="whitespace-pre-wrap leading-relaxed">
            {Array.isArray(value)
              ? value
                  .map((v) =>
                    typeof v === "string" ? v : JSON.stringify(v),
                  )
                  .join(", ")
              : typeof value === "object"
                ? JSON.stringify(value, null, 2)
                : String(value)}
          </p>
        </div>
      ))}
    </div>
  );
}

function EditDialog({
  candidate,
  onClose,
  onSave,
  saving,
}: {
  candidate: ImportCandidate;
  onClose: () => void;
  onSave: (name: string, summary: string) => void;
  saving: boolean;
}) {
  const [name, setName] = useState(candidate.name);
  const [summary, setSummary] = useState(candidate.summary ?? "");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit entry</DialogTitle>
          <DialogDescription>
            Adjust the name or summary before committing.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="edit-name">Name</Label>
            <Input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-summary">Summary</Label>
            <Textarea
              id="edit-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={4}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => onSave(name.trim(), summary.trim())}
            disabled={saving || name.trim().length === 0}
          >
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
