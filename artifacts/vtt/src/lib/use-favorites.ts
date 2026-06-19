import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListFavorites,
  useAddFavorite,
  useRemoveFavorite,
  getListFavoritesQueryKey,
  type Favorite,
  type FavoriteType,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

const LIBRARY_KIND: Record<Exclude<FavoriteType, "compendium">, string> = {
  npc: "NPC",
  encounter: "Encounter",
  hook: "Adventure Hook",
  settlement: "Settlement",
  map: "Map",
  treasure: "Treasure Hoard",
  trap: "Trap",
  table: "Random Table",
  quest: "Quest",
  puzzle: "Puzzle",
};

const COMPENDIUM_KIND: Record<string, string> = {
  spells: "Spell",
  monsters: "Monster",
  "magic-items": "Magic Item",
  equipment: "Equipment",
  feats: "Feat",
  conditions: "Condition",
  "damage-types": "Damage Type",
  races: "Race",
  subraces: "Subrace",
  classes: "Class",
  subclasses: "Subclass",
  backgrounds: "Background",
};

export type FavoriteTarget = {
  type: FavoriteType;
  refId: string;
  category?: string | null;
  name: string;
};

export function favKey(
  type: FavoriteType,
  refId: string,
  category?: string | null,
): string {
  return `${type}:${category ?? ""}:${refId}`;
}

function kindFor(type: FavoriteType, category?: string | null): string {
  if (type === "compendium") return COMPENDIUM_KIND[category ?? ""] ?? "Entry";
  return LIBRARY_KIND[type];
}

export function useFavorites() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useListFavorites();
  const add = useAddFavorite();
  const remove = useRemoveFavorite();

  const favorites = useMemo(() => data ?? [], [data]);
  const keys = useMemo(
    () =>
      new Set(
        favorites.map((f) => favKey(f.type, f.refId, f.category ?? undefined)),
      ),
    [favorites],
  );

  const isFavorite = useCallback(
    (type: FavoriteType, refId: string, category?: string | null) =>
      keys.has(favKey(type, refId, category)),
    [keys],
  );

  const queryKey = getListFavoritesQueryKey();
  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey }),
    [queryClient, queryKey],
  );

  const toggle = useCallback(
    (target: FavoriteTarget) => {
      const { type, refId, name } = target;
      const category = target.category ?? null;
      const currentlyFavorite = isFavorite(type, refId, category);
      const previous = queryClient.getQueryData<Favorite[]>(queryKey);

      if (currentlyFavorite) {
        // Optimistically remove.
        queryClient.setQueryData<Favorite[]>(queryKey, (old) =>
          (old ?? []).filter(
            (f) => favKey(f.type, f.refId, f.category) !== favKey(type, refId, category),
          ),
        );
        remove.mutate(
          {
            params: { type, refId, ...(category ? { category } : {}) },
          },
          {
            onError: (err) => {
              if (previous) queryClient.setQueryData(queryKey, previous);
              toast({
                variant: "destructive",
                title: "Could not remove favorite",
                description: (err as Error).message,
              });
            },
            onSettled: invalidate,
          },
        );
      } else {
        // Optimistically add.
        const optimistic: Favorite = {
          id: `optimistic-${refId}`,
          type,
          refId,
          category,
          name,
          kind: kindFor(type, category),
        };
        queryClient.setQueryData<Favorite[]>(queryKey, (old) => [
          optimistic,
          ...(old ?? []),
        ]);
        add.mutate(
          { data: { type, refId, category } },
          {
            onError: (err) => {
              if (previous) queryClient.setQueryData(queryKey, previous);
              toast({
                variant: "destructive",
                title: "Could not add favorite",
                description: (err as Error).message,
              });
            },
            onSettled: invalidate,
          },
        );
      }
    },
    [isFavorite, queryClient, queryKey, remove, add, invalidate, toast],
  );

  return {
    favorites,
    isLoading,
    isFavorite,
    toggle,
    isPending: add.isPending || remove.isPending,
  };
}
