export interface DiceSkin {
  id: string;
  name: string;
  /** Body material colour. */
  body: string;
  /** Edge line colour. */
  edge: string;
  /** Number / label colour. */
  label: string;
  /** PBR material feel. */
  metalness: number;
  roughness: number;
  /** Opacity (1 = opaque). Translucent skins set this below 1. */
  opacity: number;
  transparent: boolean;
  /** Accent colour used to tint the 2D (no-WebGL) fallback. */
  fallbackTint: string;
}

/**
 * Curated, device-local dice skins. Each reads well in both light and dark
 * tray backgrounds. Order here is the order shown in the picker.
 */
export const DICE_SKINS: DiceSkin[] = [
  {
    id: "amethyst",
    name: "Amethyst",
    body: "hsl(270, 52%, 54%)",
    edge: "hsl(270, 80%, 82%)",
    label: "#f6f3ff",
    metalness: 0.4,
    roughness: 0.35,
    opacity: 1,
    transparent: false,
    fallbackTint: "hsl(270, 60%, 60%)",
  },
  {
    id: "obsidian",
    name: "Obsidian",
    body: "#191920",
    edge: "#6c6c7a",
    label: "#ece9f6",
    metalness: 0.6,
    roughness: 0.3,
    opacity: 1,
    transparent: false,
    fallbackTint: "#8a8a99",
  },
  {
    id: "gold",
    name: "Gold",
    body: "hsl(43, 70%, 50%)",
    edge: "hsl(43, 92%, 78%)",
    label: "#3a2c05",
    metalness: 0.95,
    roughness: 0.25,
    opacity: 1,
    transparent: false,
    fallbackTint: "hsl(43, 72%, 52%)",
  },
  {
    id: "crystal",
    name: "Crystal",
    body: "hsl(190, 74%, 72%)",
    edge: "hsl(190, 92%, 90%)",
    label: "#063038",
    metalness: 0.1,
    roughness: 0.07,
    opacity: 0.55,
    transparent: true,
    fallbackTint: "hsl(190, 70%, 60%)",
  },
  {
    id: "bone",
    name: "Bone",
    body: "hsl(42, 40%, 87%)",
    edge: "hsl(36, 32%, 58%)",
    label: "#4a3826",
    metalness: 0.04,
    roughness: 0.8,
    opacity: 1,
    transparent: false,
    fallbackTint: "hsl(40, 42%, 64%)",
  },
  {
    id: "ruby",
    name: "Ruby",
    body: "hsl(348, 72%, 46%)",
    edge: "hsl(348, 92%, 78%)",
    label: "#fff0f3",
    metalness: 0.5,
    roughness: 0.25,
    opacity: 1,
    transparent: false,
    fallbackTint: "hsl(348, 74%, 56%)",
  },
];

export const DEFAULT_SKIN_ID = DICE_SKINS[0].id;

/** Resolve a skin id to a skin, falling back to the default when unknown. */
export function getSkin(id: string | null | undefined): DiceSkin {
  return DICE_SKINS.find((s) => s.id === id) ?? DICE_SKINS[0];
}
