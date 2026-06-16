import { useRef, useState } from "react";
import { useAuth } from "@clerk/react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookUp,
  Upload,
  FileText,
  Loader2,
  X,
  Trash2,
  ChevronRight,
} from "lucide-react";
import { useUpload } from "@workspace/object-storage-web";
import {
  useListImportJobs,
  useCreateImportJob,
  useDeleteImportJob,
  getListImportJobsQueryKey,
  type ImportFile,
  type ImportJob,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";

const ACCEPT =
  ".pdf,.docx,.doc,.txt,.md,.json,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,text/markdown";

type StagedFile = ImportFile & { size: number };

const STATUS_LABELS: Record<ImportJob["status"], string> = {
  pending: "Queued",
  processing: "Processing",
  completed: "Completed",
  failed: "Failed",
};

function jobIsActive(status: ImportJob["status"]): boolean {
  return status === "pending" || status === "processing";
}

export function ImportPage() {
  const base = import.meta.env.BASE_URL;
  const { toast } = useToast();
  const { getToken } = useAuth();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [uploadingName, setUploadingName] = useState<string | null>(null);

  const { uploadFile, isUploading } = useUpload({
    basePath: `${base}api/storage`,
    getAuthHeaders: async (): Promise<Record<string, string>> => {
      const token = await getToken();
      return token ? { Authorization: `Bearer ${token}` } : {};
    },
    onError: (err) =>
      toast({
        title: "Upload failed",
        description: err.message,
        variant: "destructive",
      }),
  });

  const jobsQuery = useListImportJobs({
    query: {
      queryKey: getListImportJobsQueryKey(),
      refetchInterval: (query) => {
        const data = query.state.data;
        return Array.isArray(data) && data.some((j) => jobIsActive(j.status))
          ? 2000
          : false;
      },
    },
  });
  const jobs = jobsQuery.data ?? [];

  const createJob = useCreateImportJob({
    mutation: {
      onSuccess: (job) => {
        queryClient.invalidateQueries({ queryKey: getListImportJobsQueryKey() });
        setStaged([]);
        toast({
          title: "Import started",
          description: "Your files are being analyzed in the background.",
        });
        navigate(`/import/${job.id}`);
      },
      onError: (err) =>
        toast({
          title: "Could not start import",
          description: err instanceof Error ? err.message : "Please try again.",
          variant: "destructive",
        }),
    },
  });

  const deleteJob = useDeleteImportJob({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: getListImportJobsQueryKey(),
        }),
    },
  });

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      setUploadingName(file.name);
      const res = await uploadFile(file);
      if (res) {
        setStaged((prev) => [
          ...prev.filter((f) => f.name !== file.name),
          {
            objectPath: res.objectPath,
            name: file.name,
            contentType: file.type || "application/octet-stream",
            size: file.size,
          },
        ]);
      }
    }
    setUploadingName(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function removeStaged(name: string) {
    setStaged((prev) => prev.filter((f) => f.name !== name));
  }

  function startImport() {
    if (staged.length === 0) return;
    createJob.mutate({
      data: {
        files: staged.map((f) => ({
          objectPath: f.objectPath,
          name: f.name,
          contentType: f.contentType,
        })),
      },
    });
  }

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-4xl font-bold font-serif tracking-tight flex items-center gap-3">
          <BookUp className="w-8 h-8 text-primary" />
          Import Books
        </h1>
        <p className="text-muted-foreground mt-1">
          Upload D&D sourcebooks — PDFs, scanned images, Word documents, or plain
          text. The AI extracts spells, monsters, items, NPCs, adventure hooks,
          and more into a review queue. Nothing goes live until you approve it.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload files</CardTitle>
          <CardDescription>
            You can upload several files at once. They stay private to you.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
            className="w-full border-2 border-dashed border-border rounded-lg p-8 flex flex-col items-center justify-center gap-2 hover:border-primary hover:bg-muted/40 transition-colors disabled:opacity-60"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
                <span className="text-sm text-muted-foreground">
                  Uploading {uploadingName}…
                </span>
              </>
            ) : (
              <>
                <Upload className="w-8 h-8 text-muted-foreground" />
                <span className="text-sm font-medium">
                  Click to choose files
                </span>
                <span className="text-xs text-muted-foreground">
                  PDF, images, Word, or text
                </span>
              </>
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          {staged.length > 0 && (
            <div className="space-y-2">
              {staged.map((f) => (
                <div
                  key={f.name}
                  className="flex items-center gap-3 rounded-md border border-border px-3 py-2"
                >
                  <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-sm truncate flex-1">{f.name}</span>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {(f.size / 1024).toFixed(0)} KB
                  </span>
                  <button
                    type="button"
                    onClick={() => removeStaged(f.name)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <Button
              onClick={startImport}
              disabled={
                staged.length === 0 || isUploading || createJob.isPending
              }
            >
              {createJob.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Start import
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-xl font-semibold font-serif">Recent imports</h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No imports yet. Upload a file to get started.
          </p>
        ) : (
          jobs.map((job) => (
            <ImportJobCard
              key={job.id}
              job={job}
              onOpen={() => navigate(`/import/${job.id}`)}
              onDelete={() => deleteJob.mutate({ jobId: job.id })}
            />
          ))
        )}
      </div>
    </div>
  );
}

function ImportJobCard({
  job,
  onOpen,
  onDelete,
}: {
  job: ImportJob;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const active = jobIsActive(job.status);
  const pct =
    job.totalUnits > 0
      ? Math.min(100, Math.round((job.processedUnits / job.totalUnits) * 100))
      : active
        ? 5
        : 100;

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  job.status === "failed"
                    ? "destructive"
                    : job.status === "completed"
                      ? "default"
                      : "secondary"
                }
              >
                {STATUS_LABELS[job.status]}
              </Badge>
              <span className="text-sm text-muted-foreground truncate">
                {job.totalFiles} file{job.totalFiles === 1 ? "" : "s"}
              </span>
            </div>
            <p className="text-sm mt-1 truncate">{job.message}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {job.status === "completed" && job.candidateCount > 0 && (
              <Button size="sm" onClick={onOpen}>
                Review
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}
            {active && (
              <Button size="sm" variant="secondary" onClick={onOpen}>
                View
              </Button>
            )}
            {!active && (
              <Button
                size="icon"
                variant="ghost"
                onClick={onDelete}
                title="Delete import"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>

        {active && (
          <div className="space-y-1">
            <Progress value={pct} />
            {job.currentFile && (
              <p className="text-xs text-muted-foreground">{job.currentFile}</p>
            )}
          </div>
        )}

        {job.status === "completed" && job.candidateCount > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(job.counts).map(([type, count]) => (
              <Badge key={type} variant="outline" className="text-xs">
                {count} {type}
              </Badge>
            ))}
          </div>
        )}

        {job.status === "failed" && job.error && (
          <p className="text-xs text-destructive">{job.error}</p>
        )}
      </CardContent>
    </Card>
  );
}
