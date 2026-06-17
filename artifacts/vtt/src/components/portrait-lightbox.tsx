import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, Sparkles } from "lucide-react";
import { resolveAssetUrl } from "@/components/map/use-html-image";
import { Button } from "@/components/ui/button";

interface PortraitLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src?: string | null;
  alt: string;
  onRegenerate?: () => void;
}

export function PortraitLightbox({ open, onOpenChange, src, alt, onRegenerate }: PortraitLightboxProps) {
  const resolved = resolveAssetUrl(src);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] flex flex-col items-center gap-4 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 focus:outline-none"
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">{alt}</DialogPrimitive.Title>
          {resolved && (
            <img
              src={resolved}
              alt={alt}
              className="max-h-[80vh] max-w-[90vw] rounded-xl border-2 border-primary/30 object-contain shadow-2xl"
            />
          )}
          {onRegenerate && (
            <Button
              variant="secondary"
              className="gap-2"
              onClick={() => onRegenerate()}
            >
              <Sparkles className="w-4 h-4" /> Regenerate
            </Button>
          )}
          <DialogPrimitive.Close className="absolute -right-3 -top-3 rounded-full bg-background p-2 text-foreground shadow-lg ring-offset-background transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">
            <X className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
