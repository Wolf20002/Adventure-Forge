import { Loader2, ImagePlus } from "lucide-react";
import { AssetImage } from "@/components/asset-image";
import { Button } from "@/components/ui/button";

/**
 * Compact AI-art control: shows a stored asset thumbnail (resolved with auth via
 * AssetImage) plus a generate/regenerate button with a pending spinner. When
 * `onView` is provided and art exists, the thumbnail becomes a button that opens
 * a full-size view.
 */
export function ArtThumb({
  url,
  pending,
  onGenerate,
  label,
  className,
  onView,
}: {
  /** Stored-asset path or absolute URL of the current art, if any. */
  url?: string | null;
  pending: boolean;
  onGenerate: () => void;
  /** Lowercase noun used in the button, e.g. "portrait", "token", "art". */
  label: string;
  className?: string;
  /** When provided and art exists, clicking the thumbnail opens a full-size view. */
  onView?: () => void;
}) {
  const box =
    "w-20 h-20 rounded-md border border-border bg-muted/40 overflow-hidden flex items-center justify-center";
  return (
    <div className={`flex flex-col items-center gap-1.5 shrink-0 ${className ?? ""}`}>
      {url && onView ? (
        <button
          type="button"
          onClick={onView}
          className={`${box} focus:outline-none focus:ring-2 focus:ring-ring`}
          aria-label={`View ${label} full size`}
        >
          <AssetImage
            src={url}
            alt={label}
            className="w-full h-full object-cover transition-transform hover:scale-105"
          />
        </button>
      ) : (
        <div className={box}>
          {url ? (
            <AssetImage
              src={url}
              alt={label}
              className="w-full h-full object-cover"
            />
          ) : (
            <ImagePlus className="w-6 h-6 text-muted-foreground/50" />
          )}
        </div>
      )}
      <Button
        size="sm"
        variant="outline"
        className="gap-1 h-7 px-2 text-xs"
        disabled={pending}
        onClick={onGenerate}
      >
        {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
        {url ? "Regenerate" : `Generate ${label}`}
      </Button>
    </div>
  );
}
