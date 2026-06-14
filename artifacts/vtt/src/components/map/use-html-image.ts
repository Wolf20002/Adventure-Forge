import { useEffect, useState } from "react";

const base = import.meta.env.BASE_URL;

export function resolveAssetUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/objects/")) return `${base}api/storage${path}`;
  return path;
}

export function useHtmlImage(src?: string | null): HTMLImageElement | undefined {
  const [image, setImage] = useState<HTMLImageElement | undefined>(undefined);

  useEffect(() => {
    const resolved = resolveAssetUrl(src);
    if (!resolved) {
      setImage(undefined);
      return;
    }
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    let active = true;
    img.onload = () => {
      if (active) setImage(img);
    };
    img.onerror = () => {
      if (active) setImage(undefined);
    };
    img.src = resolved;
    return () => {
      active = false;
    };
  }, [src]);

  return image;
}
