import { D20Icon } from "@/components/icons/d20-icon";
import { cn } from "@/lib/utils";
import {
  useFavorites,
  type FavoriteTarget,
} from "@/lib/use-favorites";

export function FavoriteToggle({
  type,
  refId,
  category,
  name,
  className,
}: FavoriteTarget & { className?: string }) {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(type, refId, category);

  return (
    <button
      type="button"
      aria-label={active ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={active}
      title={active ? "Remove from favorites" : "Add to favorites"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle({ type, refId, category, name });
      }}
      className={cn(
        "inline-flex items-center justify-center rounded-md w-8 h-8 transition-colors hover-elevate",
        active
          ? "text-primary"
          : "text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      <D20Icon
        className={cn("w-4 h-4", active ? "fill-current" : "fill-none")}
      />
    </button>
  );
}
