import { useEffect, useState } from "react";
import { getAuthToken } from "@workspace/api-client-react";

const base = import.meta.env.BASE_URL;

export function resolveAssetUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/objects/")) return `${base}api/storage${path}`;
  return path;
}

function isPrivateObjectPath(path?: string | null): path is string {
  return Boolean(path) && (path as string).startsWith("/objects/");
}

// Cache authenticated blob URLs per stored-asset path so each private object is
// fetched once and shared across every render site. The created object URLs are
// intentionally never revoked: they are referenced for the lifetime of the page
// and reused across components.
const blobUrlCache = new Map<string, Promise<string>>();

/**
 * Fetch a private `/objects/...` asset with the user's Clerk bearer token
 * attached and return a browser-usable object URL. Plain `<img>` tags and the
 * canvas image loader can both consume the resulting blob URL, and because it is
 * same-origin it does not taint a canvas.
 */
export function fetchAuthedAssetUrl(path: string): Promise<string> {
  const cached = blobUrlCache.get(path);
  if (cached) return cached;

  const promise = (async () => {
    const url = resolveAssetUrl(path)!;
    const token = await getAuthToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error(`Failed to load asset ${path}: ${res.status}`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  })();

  blobUrlCache.set(path, promise);
  // Drop failed fetches from the cache so a later attempt can retry.
  promise.catch(() => blobUrlCache.delete(path));
  return promise;
}

/**
 * Resolve a stored-asset path to a browser-usable URL, attaching the user's
 * auth for private `/objects/...` assets. Returns `undefined` until a private
 * asset has loaded; `http(s)://` and other paths pass through synchronously.
 */
export function useAssetUrl(path?: string | null): string | undefined {
  const [url, setUrl] = useState<string | undefined>(() =>
    isPrivateObjectPath(path) ? undefined : resolveAssetUrl(path),
  );

  useEffect(() => {
    if (!isPrivateObjectPath(path)) {
      setUrl(resolveAssetUrl(path));
      return;
    }
    let active = true;
    fetchAuthedAssetUrl(path)
      .then((blobUrl) => {
        if (active) setUrl(blobUrl);
      })
      .catch(() => {
        if (active) setUrl(undefined);
      });
    return () => {
      active = false;
    };
  }, [path]);

  return url;
}

export function useHtmlImage(src?: string | null): HTMLImageElement | undefined {
  const resolved = useAssetUrl(src);
  const [image, setImage] = useState<HTMLImageElement | undefined>(undefined);

  useEffect(() => {
    if (!resolved) {
      setImage(undefined);
      return;
    }
    const img = new window.Image();
    // Blob/object URLs are same-origin and safe for canvas use. Only remote
    // http(s) assets need crossOrigin to avoid tainting the canvas.
    if (resolved.startsWith("http://") || resolved.startsWith("https://")) {
      img.crossOrigin = "anonymous";
    }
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
  }, [resolved]);

  return image;
}
