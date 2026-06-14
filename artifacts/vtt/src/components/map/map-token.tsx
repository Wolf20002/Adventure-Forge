import { Group, Circle, Image as KonvaImage, Rect, Text } from "react-konva";
import type Konva from "konva";
import type { MapToken } from "@workspace/api-client-react";
import { useHtmlImage } from "./use-html-image";

const CONDITION_ABBR: Record<string, string> = {
  blinded: "BL",
  charmed: "CH",
  deafened: "DF",
  frightened: "FR",
  grappled: "GR",
  incapacitated: "IN",
  invisible: "IV",
  paralyzed: "PA",
  petrified: "PE",
  poisoned: "PO",
  prone: "PR",
  restrained: "RE",
  stunned: "ST",
  unconscious: "UN",
  exhaustion: "EX",
};

export function abbreviateCondition(c: string): string {
  return CONDITION_ABBR[c.toLowerCase()] ?? c.slice(0, 2).toUpperCase();
}

interface MapTokenShapeProps {
  token: MapToken;
  gridSize: number;
  draggable: boolean;
  isDM: boolean;
  onDragEnd: (x: number, y: number) => void;
  onContextMenu: (token: MapToken, clientX: number, clientY: number) => void;
}

export function MapTokenShape({
  token,
  gridSize,
  draggable,
  isDM,
  onDragEnd,
  onContextMenu,
}: MapTokenShapeProps) {
  const image = useHtmlImage(token.imageUrl);
  const diameter = gridSize * token.size;
  const radius = diameter / 2;

  const handleContext = (e: Konva.KonvaEventObject<PointerEvent>) => {
    e.evt.preventDefault();
    e.cancelBubble = true;
    onContextMenu(token, e.evt.clientX, e.evt.clientY);
  };

  const showHp = token.currentHp != null && token.maxHp != null && token.maxHp > 0;
  const hpRatio = showHp
    ? Math.max(0, Math.min(1, (token.currentHp as number) / (token.maxHp as number)))
    : 1;
  const hpColor = hpRatio > 0.5 ? "#22c55e" : hpRatio > 0.25 ? "#eab308" : "#ef4444";

  return (
    <Group
      x={token.x}
      y={token.y}
      draggable={draggable}
      opacity={token.hiddenFromPlayers && isDM ? 0.5 : 1}
      onDragEnd={(e) => onDragEnd(e.target.x(), e.target.y())}
      onContextMenu={handleContext}
    >
      {image ? (
        <Group
          clipFunc={(ctx) => {
            ctx.arc(0, 0, radius, 0, Math.PI * 2, false);
          }}
        >
          <KonvaImage
            image={image}
            x={-radius}
            y={-radius}
            width={diameter}
            height={diameter}
          />
        </Group>
      ) : (
        <Circle radius={radius} fill={token.color} />
      )}
      <Circle radius={radius} stroke={token.color} strokeWidth={3} />

      {/* Name label */}
      <Text
        text={token.name}
        fontSize={Math.max(11, gridSize * 0.22)}
        fontStyle="bold"
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={0.6}
        align="center"
        width={diameter + 40}
        x={-(diameter + 40) / 2}
        y={radius + 4}
      />

      {/* HP bar */}
      {showHp && (
        <Group y={-radius - 12}>
          <Rect
            x={-radius}
            y={0}
            width={diameter}
            height={6}
            fill="#1f2937"
            cornerRadius={3}
          />
          <Rect
            x={-radius}
            y={0}
            width={diameter * hpRatio}
            height={6}
            fill={hpColor}
            cornerRadius={3}
          />
        </Group>
      )}

      {/* Condition badges */}
      {token.conditions.map((cond, i) => (
        <Group key={cond} x={-radius + i * 18} y={-radius - (showHp ? 32 : 20)}>
          <Circle radius={8} fill="#7c3aed" stroke="#ffffff" strokeWidth={1} />
          <Text
            text={abbreviateCondition(cond)}
            fontSize={8}
            fontStyle="bold"
            fill="#ffffff"
            align="center"
            verticalAlign="middle"
            width={16}
            height={16}
            x={-8}
            y={-8}
          />
        </Group>
      ))}

      {token.hiddenFromPlayers && isDM && (
        <Text
          text="HIDDEN"
          fontSize={9}
          fontStyle="bold"
          fill="#f59e0b"
          align="center"
          width={diameter + 20}
          x={-(diameter + 20) / 2}
          y={-radius - (showHp ? 44 : 32)}
        />
      )}
    </Group>
  );
}
