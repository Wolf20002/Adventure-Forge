import { type ImgHTMLAttributes } from "react";
import { useAssetUrl } from "@/components/map/use-html-image";

type AssetImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  /** Raw stored-asset path (e.g. `/objects/...`) or absolute URL. */
  src?: string | null;
};

/**
 * Renders a stored asset, loading private `/objects/...` assets with the user's
 * auth attached (via an authenticated fetch → object URL). Renders nothing until
 * a private asset has resolved.
 */
export function AssetImage({ src, alt = "", ...props }: AssetImageProps) {
  const resolved = useAssetUrl(src);
  if (!resolved) return null;
  return <img src={resolved} alt={alt} {...props} />;
}
