import { Component, useCallback, useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { dieLabel } from "@/lib/dice";
import { DieMesh } from "./die-mesh";
import { getSkin } from "./dice-skins";

interface VisualDie {
  sides: number;
  labels: string[];
  targetIndex: number;
}

function range(n: number, fn: (i: number) => string): string[] {
  return Array.from({ length: n }, (_, i) => fn(i));
}

/** Expand a logical roll into the dice the tray actually renders. */
function toVisualDice(dice: { sides: number; value: number }[]): VisualDie[] {
  const out: VisualDie[] = [];
  for (const d of dice) {
    if (d.sides === 100) {
      const tens = Math.floor(d.value / 10) % 10;
      const units = d.value % 10;
      out.push({
        sides: 10,
        labels: range(10, (i) => String(i * 10).padStart(2, "0")),
        targetIndex: tens,
      });
      out.push({
        sides: 10,
        labels: range(10, (i) => String(i)),
        targetIndex: units,
      });
    } else {
      const safeValue = Math.min(Math.max(d.value, 1), d.sides);
      out.push({
        sides: d.sides,
        labels: range(d.sides, (i) => String(i + 1)),
        targetIndex: safeValue - 1,
      });
    }
  }
  return out;
}

function layoutSlots(n: number): [number, number][] {
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const spacing = 1.75;
  const slots: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const colsInRow = Math.min(cols, n - r * cols);
    const x = (c - (colsInRow - 1) / 2) * spacing;
    const z = (r - (rows - 1) / 2) * spacing;
    slots.push([x, z]);
  }
  return slots;
}

/** 2D fallback shown when WebGL is unavailable; still signals completion. */
function Dice2DFallback({
  dice,
  onComplete,
  tint,
}: {
  dice: { sides: number; value: number }[];
  onComplete?: () => void;
  tint?: string;
}) {
  useEffect(() => {
    onComplete?.();
  }, [onComplete]);
  const style: CSSProperties | undefined = tint
    ? {
        borderColor: tint,
        color: tint,
        backgroundColor: `color-mix(in srgb, ${tint} 14%, transparent)`,
      }
    : undefined;
  return (
    <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-3 p-4">
      {dice.map((d, i) => (
        <div
          key={i}
          className="flex flex-col items-center justify-center w-16 h-16 rounded-lg border-2 border-primary/40 bg-primary/10 text-primary"
          style={style}
        >
          <span className="text-[10px] font-mono opacity-70">{dieLabel(d.sides)}</span>
          <span className="text-2xl font-bold font-mono">{d.value}</span>
        </div>
      ))}
    </div>
  );
}

let webglSupport: boolean | null = null;
/** Feature-detect WebGL once so we never mount a Canvas that would throw. */
function isWebGLAvailable(): boolean {
  if (webglSupport !== null) return webglSupport;
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    webglSupport = !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export interface DiceTray3DProps {
  rollId: number;
  dice: { sides: number; value: number }[];
  onComplete?: () => void;
  className?: string;
  /** Active dice skin id; falls back to the default skin when unset/unknown. */
  skinId?: string;
}

export function DiceTray3D({ rollId, dice, onComplete, className, skinId }: DiceTray3DProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const skin = getSkin(skinId);
  // The die look comes from the active skin; the floor stays theme-based so
  // both light and dark trays read well behind any skin.
  const colors = {
    die: skin.body,
    edge: skin.edge,
    label: skin.label,
    floor: isDark ? "#15101f" : "#d8d2e6",
  };

  const visualDice = useMemo(() => toVisualDice(dice), [dice]);
  const slots = useMemo(() => layoutSlots(visualDice.length), [visualDice.length]);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const settledRef = useRef(0);

  useEffect(() => {
    settledRef.current = 0;
  }, [rollId]);

  const handleSettled = useCallback(() => {
    settledRef.current += 1;
    if (settledRef.current >= visualDice.length) {
      onCompleteRef.current?.();
    }
  }, [visualDice.length]);

  // Pull the camera back as more dice are added so the whole tray stays framed.
  const spread = Math.max(slots.length, 1);
  const camDist = 6.2 + Math.min(spread, 9) * 0.55;

  if (!isWebGLAvailable()) {
    return (
      <div className={cn("relative w-full overflow-hidden", className)}>
        <Dice2DFallback key={rollId} dice={dice} onComplete={onComplete} tint={skin.fallbackTint} />
      </div>
    );
  }

  return (
    <div className={cn("relative w-full overflow-hidden", className)}>
      <WebGLErrorBoundary
        fallback={<Dice2DFallback key={rollId} dice={dice} onComplete={onComplete} tint={skin.fallbackTint} />}
      >
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        camera={{ position: [0, camDist * 0.92, camDist], fov: 42, near: 0.1, far: 100 }}
      >
        <ambientLight intensity={isDark ? 0.55 : 0.85} />
        <directionalLight
          position={[4, 9, 5]}
          intensity={isDark ? 1.5 : 1.9}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <pointLight position={[-5, 4, -3]} intensity={isDark ? 0.7 : 0.3} color="#a970ff" />

        {visualDice.map((die, i) => (
          <DieMesh
            key={i}
            sides={die.sides}
            labels={die.labels}
            targetIndex={die.targetIndex}
            slot={slots[i] ?? [0, 0]}
            rollId={rollId}
            startDelay={i * 0.08}
            color={colors.die}
            edgeColor={colors.edge}
            labelColor={colors.label}
            metalness={skin.metalness}
            roughness={skin.roughness}
            opacity={skin.opacity}
            transparent={skin.transparent}
            onSettled={handleSettled}
          />
        ))}

        <ContactShadows
          position={[0, 0, 0]}
          opacity={isDark ? 0.55 : 0.35}
          scale={16}
          blur={2.4}
          far={6}
          color={isDark ? "#000000" : "#3b2d63"}
        />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <circleGeometry args={[9, 48]} />
          <meshStandardMaterial color={colors.floor} roughness={0.95} metalness={0.05} />
        </mesh>
      </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
