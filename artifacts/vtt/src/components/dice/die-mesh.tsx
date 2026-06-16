import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  getDieGeometry,
  faceUpQuaternion,
  labelQuaternion,
  type DieFace,
} from "./die-faces";

const REST_Y = 0.6;
const DROP_HEIGHT = 5.6;
const DURATION = 1.5;

function randomAxis(): THREE.Vector3 {
  return new THREE.Vector3(
    Math.random() - 0.5,
    Math.random() - 0.5,
    Math.random() - 0.5,
  ).normalize();
}

const textureCache = new Map<string, THREE.CanvasTexture>();

function labelTexture(text: string, color: string): THREE.CanvasTexture {
  const key = `${text}|${color}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = color;
  ctx.font = `bold ${text.length > 2 ? 120 : 150}px "Cinzel", "Times New Roman", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Underline 6/9 so they read unambiguously.
  ctx.fillText(text, size / 2, size / 2 + 6);
  if (text === "6" || text === "9") {
    ctx.fillRect(size / 2 - 40, size / 2 + 70, 80, 12);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function easeOutCubic(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}

export interface DieMeshProps {
  sides: number;
  labels: string[];
  targetIndex: number;
  slot: [number, number];
  rollId: number;
  startDelay: number;
  color: string;
  edgeColor: string;
  labelColor: string;
  metalness: number;
  roughness: number;
  opacity: number;
  transparent: boolean;
  onSettled?: () => void;
}

export function DieMesh({
  sides,
  labels,
  targetIndex,
  slot,
  rollId,
  startDelay,
  color,
  edgeColor,
  labelColor,
  metalness,
  roughness,
  opacity,
  transparent,
  onSettled,
}: DieMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const startTimeRef = useRef<number | null>(null);
  const lastRollRef = useRef<number>(-1);
  const settledRef = useRef(false);

  const { geometry, faces, labelSize } = useMemo(() => getDieGeometry(sides), [sides]);
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry, 12), [geometry]);

  // Per-roll animation plan (random tumble that lands exactly on the target face).
  const plan = useMemo(() => {
    const safeIndex = Math.min(targetIndex, faces.length - 1);
    const face: DieFace = faces[safeIndex] ?? faces[0];
    const targetQuat = faceUpQuaternion(face, Math.random() * Math.PI * 2);
    const axisA = randomAxis();
    const axisB = randomAxis();
    // Livelier throw: more spin, a longer multi-axis tumble, and a wider
    // initial scatter so the die flies in from the edge of the tray.
    const spin = Math.PI * (6 + Math.random() * 5);
    const tumble = Math.PI * (5 + Math.random() * 4);
    const throwAngle = Math.random() * Math.PI * 2;
    const throwDist = 2.4 + Math.random() * 1.6;
    const origin: [number, number] = [
      slot[0] + Math.cos(throwAngle) * throwDist,
      slot[1] + Math.sin(throwAngle) * throwDist,
    ];
    const bounceFreq = 3.3 + Math.random() * 1.3;
    return { targetQuat, axisA, axisB, spin, tumble, origin, bounceFreq };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollId, sides, targetIndex, faces]);

  useFrame((state) => {
    const group = groupRef.current;
    if (!group) return;

    if (lastRollRef.current !== rollId) {
      lastRollRef.current = rollId;
      startTimeRef.current = state.clock.elapsedTime;
      settledRef.current = false;
    }
    if (startTimeRef.current === null) return;

    const elapsed = state.clock.elapsedTime - startTimeRef.current - startDelay;
    const p = THREE.MathUtils.clamp(elapsed / DURATION, 0, 1);
    const e = easeOutCubic(p);

    // Orientation: random spin + tumble that decays to the exact target quaternion.
    const delta = new THREE.Quaternion()
      .setFromAxisAngle(plan.axisA, plan.spin * (1 - e))
      .multiply(new THREE.Quaternion().setFromAxisAngle(plan.axisB, plan.tumble * (1 - e)));
    group.quaternion.copy(delta.multiply(plan.targetQuat));

    // Position: thrown in from the edge -> slot horizontally, with a stronger
    // decaying multi-bounce vertically for a livelier settle.
    const px = THREE.MathUtils.lerp(plan.origin[0], slot[0], e);
    const pz = THREE.MathUtils.lerp(plan.origin[1], slot[1], e);
    const bounce = Math.abs(Math.cos(p * Math.PI * plan.bounceFreq));
    const py = REST_Y + DROP_HEIGHT * Math.pow(1 - p, 1.5) * bounce;
    group.position.set(px, py, pz);

    if (p >= 1 && !settledRef.current) {
      settledRef.current = true;
      onSettled?.();
    }
  });

  return (
    <group ref={groupRef}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          metalness={metalness}
          roughness={roughness}
          opacity={opacity}
          transparent={transparent}
          flatShading
        />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={edgeColor} transparent opacity={0.5} />
      </lineSegments>
      {faces.map((face, i) => (
        <mesh
          key={i}
          position={face.center.clone().multiplyScalar(1.015)}
          quaternion={labelQuaternion(face)}
        >
          <planeGeometry args={[labelSize, labelSize]} />
          <meshBasicMaterial
            map={labelTexture(labels[i] ?? "", labelColor)}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
