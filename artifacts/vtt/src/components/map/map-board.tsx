import { useEffect, useMemo, useRef, useState } from "react";
import { Stage, Layer, Image as KonvaImage, Line, Rect, Circle, Text, Group } from "react-konva";
import type Konva from "konva";
import {
  useListMaps,
  useGetMap,
  useCreateMap,
  useUpdateMap,
  useDeleteMap,
  useAddMapToken,
  useUpdateMapToken,
  useDeleteMapToken,
  useGetCompendiumFacets,
  getListMapsQueryKey,
  getGetMapQueryKey,
} from "@workspace/api-client-react";
import type {
  GameMap,
  MapToken,
  DrawingShape,
  DrawingShapeTool,
  Character,
  CompendiumEntry,
  ListCompendiumParams,
  LootCache,
  LootItem,
} from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { useQueryClient } from "@tanstack/react-query";
import {
  Pen,
  Minus,
  Square,
  Circle as CircleIcon,
  Type,
  Eraser,
  PaintBucket,
  Layers,
  MousePointer2,
  Hand,
  Cloud,
  Eye,
  EyeOff,
  Grid3x3,
  ImagePlus,
  UserPlus,
  Plus,
  Trash2,
  ZoomIn,
  ZoomOut,
  Map as MapIcon,
  Gem,
  Search,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useHtmlImage } from "./use-html-image";
import {
  useInfiniteCompendium,
  useInfiniteScrollSentinel,
} from "@/components/compendium/use-infinite-compendium";
import { AssetImage } from "@/components/asset-image";
import { MapTokenShape } from "./map-token";
import { cn } from "@/lib/utils";

type Tool = DrawingShapeTool | "select" | "pan" | "eraser" | "fog";

const COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#8b5cf6", "#ec4899", "#ffffff", "#000000"];
const CONDITIONS = [
  "Blinded", "Charmed", "Deafened", "Frightened", "Grappled", "Incapacitated",
  "Invisible", "Paralyzed", "Petrified", "Poisoned", "Prone", "Restrained",
  "Stunned", "Unconscious", "Exhaustion",
];

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const MONSTER_ENEMY_COLOR = "#b91c1c";

function monsterSizeToTokenSize(size: unknown): number {
  switch (String(size ?? "").toLowerCase()) {
    case "large":
      return 2;
    case "huge":
      return 3;
    case "gargantuan":
      return 4;
    default:
      return 1; // tiny, small, medium
  }
}

function monsterImageUrl(data: Record<string, unknown>): string | undefined {
  for (const key of ["imageUrl", "image", "portraitUrl", "artUrl", "tokenUrl"]) {
    const v = data[key];
    if (typeof v === "string" && v.length > 0) return v;
  }
  return undefined;
}

function nextDuplicateName(name: string, existing: MapToken[]): string {
  const taken = new Set(existing.map((t) => t.name));
  const match = name.match(/^(.*?)\s*(\d+)$/);
  const base = match ? match[1].trim() : name.trim();
  let n = match ? parseInt(match[2], 10) + 1 : 2;
  let candidate = `${base} ${n}`;
  while (taken.has(candidate)) {
    n += 1;
    candidate = `${base} ${n}`;
  }
  return candidate;
}

export function MapBoard({
  sessionId,
  isDM,
  partyCharacters,
}: {
  sessionId: string;
  isDM: boolean;
  partyCharacters?: Character[];
}) {
  const queryClient = useQueryClient();
  const { data: maps } = useListMaps(sessionId, {
    query: { enabled: !!sessionId, queryKey: getListMapsQueryKey(sessionId) },
  });

  const [activeMapId, setActiveMapId] = useState<string | null>(null);
  const prevServerActiveIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!maps || maps.length === 0) {
      setActiveMapId(null);
      prevServerActiveIdRef.current = null;
      return;
    }
    const serverActive = maps.find((m) => m.isActive) ?? maps[0];
    const serverActiveId = serverActive.id;
    // When the server designates a new active map, all clients snap to it.
    if (serverActiveId !== prevServerActiveIdRef.current) {
      prevServerActiveIdRef.current = serverActiveId;
      setActiveMapId(serverActiveId);
      return;
    }
    // Server active unchanged — keep local selection if it still exists.
    if (activeMapId && maps.some((m) => m.id === activeMapId)) return;
    setActiveMapId(serverActiveId);
  }, [maps, activeMapId]);

  const { data: map } = useGetMap(activeMapId ?? "", {
    query: {
      enabled: !!activeMapId,
      queryKey: getGetMapQueryKey(activeMapId ?? ""),
    },
  });

  if (!maps || maps.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 text-muted-foreground">
        <MapIcon className="w-16 h-16 opacity-40" />
        <p>No battle maps yet.</p>
        {isDM ? (
          <CreateMapDialog sessionId={sessionId} onCreated={setActiveMapId} />
        ) : (
          <p className="text-sm">Waiting for the DM to create a map.</p>
        )}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 p-2 border-b border-border bg-card shrink-0 overflow-x-auto">
        <Select value={activeMapId ?? undefined} onValueChange={setActiveMapId}>
          <SelectTrigger className="w-44 h-8 text-sm shrink-0">
            <SelectValue placeholder="Select map" />
          </SelectTrigger>
          <SelectContent>
            {maps.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
                {m.isActive ? " (active)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isDM && <CreateMapDialog sessionId={sessionId} onCreated={setActiveMapId} />}
      </div>
      {map ? (
        <MapCanvas key={map.id} map={map} isDM={isDM} partyCharacters={partyCharacters} />
      ) : (
        <div className="flex-1 flex items-center justify-center text-muted-foreground">Loading map...</div>
      )}
    </div>
  );
}

function MapCanvas({
  map,
  isDM,
  partyCharacters,
}: {
  map: GameMap;
  isDM: boolean;
  partyCharacters?: Character[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [scale, setScale] = useState(1);
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });

  const [tool, setTool] = useState<Tool>("select");
  const [color, setColor] = useState("#ef4444");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [fogBrush, setFogBrush] = useState(80);
  const [dmRevealFog, setDmRevealFog] = useState(true);
  const [drawTarget, setDrawTarget] = useState<"object" | "annotation">("object");
  const [layers, setLayers] = useState({
    background: true,
    object: true,
    tokens: true,
    annotations: true,
    fog: true,
    loot: true,
  });

  const [draft, setDraft] = useState<DrawingShape | null>(null);
  const [fogDraft, setFogDraft] = useState<{ x: number; y: number; radius: number }[] | null>(null);
  const isDrawing = useRef(false);
  const lastFog = useRef<{ x: number; y: number } | null>(null);

  const [ctxToken, setCtxToken] = useState<{ token: MapToken; x: number; y: number } | null>(null);
  const [editToken, setEditToken] = useState<MapToken | null>(null);
  const [editLoot, setEditLoot] = useState<LootCache | null>(null);

  const bgImage = useHtmlImage(map.backgroundUrl);

  const updateMap = useUpdateMap();
  const addToken = useAddMapToken();
  const updateToken = useUpdateMapToken();
  const deleteToken = useDeleteMapToken();

  const duplicateToken = (t: MapToken) => {
    const offset = Math.round(map.gridSize * 0.75);
    addToken.mutate({
      mapId: map.id,
      data: {
        name: nextDuplicateName(t.name, map.tokens),
        color: t.color,
        imageUrl: t.imageUrl ?? undefined,
        size: t.size,
        x: t.x + offset,
        y: t.y + offset,
        currentHp: t.currentHp ?? undefined,
        maxHp: t.maxHp ?? undefined,
        conditions: t.conditions,
        hiddenFromPlayers: t.hiddenFromPlayers,
      },
    });
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setSize({ width: el.clientWidth, height: el.clientHeight });
    });
    observer.observe(el);
    setSize({ width: el.clientWidth, height: el.clientHeight });
    return () => observer.disconnect();
  }, []);

  const persistDrawings = (drawings: DrawingShape[]) => {
    updateMap.mutate({ mapId: map.id, data: { drawings } });
  };
  const persistFog = (reveals: { x: number; y: number; radius: number }[]) => {
    updateMap.mutate({ mapId: map.id, data: { fog: { reveals } } });
  };
  const persistAnnotations = (annotations: DrawingShape[]) => {
    updateMap.mutate({ mapId: map.id, data: { annotations } });
  };
  const persistLootCaches = (lootCaches: LootCache[]) => {
    updateMap.mutate({ mapId: map.id, data: { lootCaches } });
  };
  const persistShape = (shape: DrawingShape) => {
    if (drawTarget === "annotation") {
      persistAnnotations([...map.annotations, shape]);
    } else {
      persistDrawings([...map.drawings, shape]);
    }
  };

  const relPointer = (): { x: number; y: number } | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    const pos = stage.getRelativePointerPosition();
    return pos ? { x: pos.x, y: pos.y } : null;
  };

  const handleMouseDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (ctxToken) setCtxToken(null);
    // Only act on empty-canvas clicks for drawing/fog (tokens stop propagation via their own handlers)
    const pos = relPointer();
    if (!pos) return;

    if (tool === "fog" && isDM) {
      lastFog.current = { x: pos.x, y: pos.y };
      isDrawing.current = true;
      // Accumulate the stroke locally; persist once on mouse up to avoid
      // stale-prop last-write-wins overwriting earlier reveals.
      setFogDraft([...map.fog.reveals, { x: pos.x, y: pos.y, radius: fogBrush }]);
      return;
    }
    if (tool === "eraser" && isDM) {
      return;
    }
    if (["pen", "line", "rect", "circle", "text", "fill"].includes(tool) && isDM) {
      if (tool === "text") {
        const text = window.prompt("Enter label text:");
        if (text) {
          const shape: DrawingShape = {
            id: uid(), tool: "text", points: [], x: pos.x, y: pos.y,
            text, fontSize: 20, color, strokeWidth,
          };
          persistShape(shape);
        }
        return;
      }
      isDrawing.current = true;
      const base: DrawingShape = {
        id: uid(), tool: tool as DrawingShapeTool, points: [pos.x, pos.y],
        x: pos.x, y: pos.y, color, strokeWidth,
      };
      if (tool === "rect") { base.width = 0; base.height = 0; }
      if (tool === "circle") base.radius = 0;
      setDraft(base);
    }
  };

  const handleMouseMove = () => {
    if (!isDrawing.current) return;
    const pos = relPointer();
    if (!pos) return;

    if (tool === "fog" && isDM) {
      if (lastFog.current) {
        const dx = pos.x - lastFog.current.x;
        const dy = pos.y - lastFog.current.y;
        if (Math.hypot(dx, dy) < fogBrush / 2) return;
      }
      lastFog.current = { x: pos.x, y: pos.y };
      const point = { x: pos.x, y: pos.y, radius: fogBrush };
      setFogDraft((prev) => [...(prev ?? map.fog.reveals), point]);
      return;
    }
    if (!draft) return;
    if (draft.tool === "pen" || draft.tool === "fill") {
      setDraft({ ...draft, points: [...draft.points, pos.x, pos.y] });
    } else if (draft.tool === "line") {
      setDraft({ ...draft, points: [draft.points[0], draft.points[1], pos.x, pos.y] });
    } else if (draft.tool === "rect") {
      setDraft({ ...draft, width: pos.x - (draft.x ?? 0), height: pos.y - (draft.y ?? 0) });
    } else if (draft.tool === "circle") {
      const dx = pos.x - (draft.x ?? 0);
      const dy = pos.y - (draft.y ?? 0);
      setDraft({ ...draft, radius: Math.sqrt(dx * dx + dy * dy) });
    }
  };

  const handleMouseUp = () => {
    if (tool === "fog") {
      if (isDrawing.current && fogDraft) {
        persistFog(fogDraft);
      }
      setFogDraft(null);
      lastFog.current = null;
      isDrawing.current = false;
      return;
    }
    if (isDrawing.current && draft) {
      persistShape(draft);
      setDraft(null);
    }
    isDrawing.current = false;
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const oldScale = scale;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const mousePointTo = {
      x: (pointer.x - stagePos.x) / oldScale,
      y: (pointer.y - stagePos.y) / oldScale,
    };
    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const newScale = Math.min(4, Math.max(0.2, oldScale * (direction > 0 ? 1.1 : 1 / 1.1)));
    setScale(newScale);
    setStagePos({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  const zoomBy = (factor: number) => {
    setScale((s) => Math.min(4, Math.max(0.2, s * factor)));
  };

  const eraseShape = (id: string) => {
    if (!isDM || tool !== "eraser") return;
    if (map.drawings.some((s) => s.id === id)) {
      persistDrawings(map.drawings.filter((s) => s.id !== id));
    } else {
      persistAnnotations(map.annotations.filter((s) => s.id !== id));
    }
  };

  const gridLines = useMemo(() => buildGrid(map), [map.width, map.height, map.gridSize, map.gridType, map.gridVisible]);

  const draggableTokens = tool === "select";

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Toolbar */}
      <div className="flex items-center gap-1 p-2 border-b border-border bg-card/80 shrink-0 flex-wrap">
        <ToolButton active={tool === "select"} onClick={() => setTool("select")} title="Select / Move tokens"><MousePointer2 className="w-4 h-4" /></ToolButton>
        <ToolButton active={tool === "pan"} onClick={() => setTool("pan")} title="Pan"><Hand className="w-4 h-4" /></ToolButton>
        {isDM && (
          <>
            <div className="w-px h-6 bg-border mx-1" />
            <ToolButton active={tool === "pen"} onClick={() => setTool("pen")} title="Pen"><Pen className="w-4 h-4" /></ToolButton>
            <ToolButton active={tool === "line"} onClick={() => setTool("line")} title="Line"><Minus className="w-4 h-4" /></ToolButton>
            <ToolButton active={tool === "rect"} onClick={() => setTool("rect")} title="Rectangle"><Square className="w-4 h-4" /></ToolButton>
            <ToolButton active={tool === "circle"} onClick={() => setTool("circle")} title="Circle"><CircleIcon className="w-4 h-4" /></ToolButton>
            <ToolButton active={tool === "text"} onClick={() => setTool("text")} title="Text"><Type className="w-4 h-4" /></ToolButton>
            <ToolButton active={tool === "fill"} onClick={() => setTool("fill")} title="Fill area (freehand)"><PaintBucket className="w-4 h-4" /></ToolButton>
            <ToolButton active={tool === "eraser"} onClick={() => setTool("eraser")} title="Eraser (click a shape)"><Eraser className="w-4 h-4" /></ToolButton>
            <div className="w-px h-6 bg-border mx-1" />
            <div className="flex items-center gap-1">
              <Button variant={drawTarget === "object" ? "default" : "outline"} size="sm" className="h-8 px-2 text-xs" onClick={() => setDrawTarget("object")} title="Draw on the shared layer (everyone sees)">Shared</Button>
              <Button variant={drawTarget === "annotation" ? "default" : "outline"} size="sm" className="h-8 px-2 text-xs" onClick={() => setDrawTarget("annotation")} title="Draw on the DM-only annotation layer">DM</Button>
            </div>
            <div className="w-px h-6 bg-border mx-1" />
            <div className="flex items-center gap-1">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={cn("w-5 h-5 rounded-full border", color === c ? "ring-2 ring-offset-1 ring-primary" : "border-border")}
                  style={{ backgroundColor: c }}
                  title={c}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 px-2 w-28">
              <span className="text-xs text-muted-foreground">{strokeWidth}px</span>
              <Slider value={[strokeWidth]} min={1} max={20} step={1} onValueChange={(v) => setStrokeWidth(v[0])} />
            </div>
          </>
        )}
        <div className="flex-1" />
        {isDM && (
          <>
            <ToolButton active={tool === "fog"} onClick={() => setTool("fog")} title="Fog reveal brush"><Cloud className="w-4 h-4" /></ToolButton>
            {tool === "fog" && (
              <div className="flex items-center gap-2 px-2 w-28">
                <span className="text-xs text-muted-foreground">{fogBrush}</span>
                <Slider value={[fogBrush]} min={20} max={200} step={10} onValueChange={(v) => setFogBrush(v[0])} />
              </div>
            )}
            <Button variant="outline" size="sm" className="h-8 gap-1" onClick={() => updateMap.mutate({ mapId: map.id, data: { fogEnabled: !map.fogEnabled } })}>
              {map.fogEnabled ? "Fog On" : "Fog Off"}
            </Button>
            <Button variant="outline" size="sm" className="h-8 gap-1" onClick={() => setDmRevealFog((v) => !v)} title="Toggle DM view of hidden areas">
              {dmRevealFog ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </Button>
            <Button variant="outline" size="sm" className="h-8 gap-1" onClick={() => updateMap.mutate({ mapId: map.id, data: { gridVisible: !map.gridVisible } })} title="Toggle grid">
              <Grid3x3 className="w-4 h-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1" title="Layer visibility"><Layers className="w-4 h-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Layers</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked={layers.background} onCheckedChange={(v) => setLayers((p) => ({ ...p, background: !!v }))}>Background</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={layers.object} onCheckedChange={(v) => setLayers((p) => ({ ...p, object: !!v }))}>Drawings</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={layers.tokens} onCheckedChange={(v) => setLayers((p) => ({ ...p, tokens: !!v }))}>Tokens</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={layers.annotations} onCheckedChange={(v) => setLayers((p) => ({ ...p, annotations: !!v }))}>DM Annotations</DropdownMenuCheckboxItem>
                {isDM && <DropdownMenuCheckboxItem checked={layers.loot} onCheckedChange={(v) => setLayers((p) => ({ ...p, loot: !!v }))}>Loot Caches</DropdownMenuCheckboxItem>}
                <DropdownMenuCheckboxItem checked={layers.fog} onCheckedChange={(v) => setLayers((p) => ({ ...p, fog: !!v }))}>Fog</DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <GridControls map={map} updateMap={updateMap} />
            <BackgroundUpload map={map} updateMap={updateMap} />
            <AddTokenDialog map={map} partyCharacters={partyCharacters} />
          </>
        )}
        <div className="w-px h-6 bg-border mx-1" />
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => zoomBy(1 / 1.2)}><ZoomOut className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => zoomBy(1.2)}><ZoomIn className="w-4 h-4" /></Button>
      </div>

      {/* Canvas */}
      <div ref={containerRef} className="flex-1 min-h-0 bg-[#0b1020] relative overflow-hidden">
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          scaleX={scale}
          scaleY={scale}
          x={stagePos.x}
          y={stagePos.y}
          draggable={tool === "pan"}
          onDragEnd={(e) => setStagePos({ x: e.target.x(), y: e.target.y() })}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onWheel={handleWheel}
        >
          {/* Background + grid + drawings */}
          <Layer>
            <Rect x={0} y={0} width={map.width} height={map.height} fill="#111827" />
            {layers.background && bgImage && <KonvaImage image={bgImage} x={0} y={0} width={map.width} height={map.height} />}
            {gridLines}
            {layers.object && map.drawings.map((s) => (
              <DrawingShapeView key={s.id} shape={s} onClick={() => eraseShape(s.id)} eraser={tool === "eraser" && isDM} />
            ))}
            {draft && <DrawingShapeView shape={draft} />}
            {isDM && layers.annotations && map.annotations.map((s) => (
              <DrawingShapeView key={s.id} shape={s} onClick={() => eraseShape(s.id)} eraser={tool === "eraser" && isDM} />
            ))}
          </Layer>

          {/* Tokens */}
          {layers.tokens && (
          <Layer>
            {map.tokens.map((t) => (
              <MapTokenShape
                key={t.id}
                token={t}
                gridSize={map.gridSize}
                draggable={draggableTokens}
                isDM={isDM}
                onDragEnd={(x, y) => {
                  const p = snapPoint(x, y, map);
                  updateToken.mutate({ tokenId: t.id, data: { x: p.x, y: p.y } });
                }}
                onContextMenu={(token, cx, cy) => isDM && setCtxToken({ token, x: cx, y: cy })}
              />
            ))}
          </Layer>
          )}

          {/* DM-only loot caches */}
          {isDM && layers.loot && map.lootCaches.length > 0 && (
            <Layer>
              {map.lootCaches.map((cache) => (
                <Group
                  key={cache.id}
                  x={cache.x}
                  y={cache.y}
                  onClick={() => setEditLoot(cache)}
                  onTap={() => setEditLoot(cache)}
                  onMouseEnter={(e) => {
                    const c = e.target.getStage()?.container();
                    if (c) c.style.cursor = "pointer";
                  }}
                  onMouseLeave={(e) => {
                    const c = e.target.getStage()?.container();
                    if (c) c.style.cursor = "default";
                  }}
                >
                  <Circle
                    radius={map.gridSize * 0.35}
                    fill="#a16207"
                    stroke="#fde047"
                    strokeWidth={3}
                  />
                  <Text
                    text="💰"
                    fontSize={map.gridSize * 0.4}
                    offsetX={map.gridSize * 0.2}
                    offsetY={map.gridSize * 0.22}
                  />
                  <Text
                    text={cache.label}
                    fontSize={14}
                    fill="#fde047"
                    align="center"
                    width={map.gridSize * 2.5}
                    offsetX={map.gridSize * 1.25}
                    y={map.gridSize * 0.4}
                  />
                </Group>
              ))}
            </Layer>
          )}

          {/* Fog */}
          {map.fogEnabled && layers.fog && (
            <Layer listening={false}>
              <Group
                opacity={isDM && dmRevealFog ? 0.45 : 1}
              >
                <Rect x={0} y={0} width={map.width} height={map.height} fill="#000000" />
                {(fogDraft ?? map.fog.reveals).map((r, i) => (
                  <Circle
                    key={i}
                    x={r.x}
                    y={r.y}
                    radius={r.radius}
                    fill="#000000"
                    globalCompositeOperation="destination-out"
                  />
                ))}
              </Group>
            </Layer>
          )}
        </Stage>

        {/* Token context menu */}
        {ctxToken && (
          <TokenContextMenu
            data={ctxToken}
            onClose={() => setCtxToken(null)}
            onEdit={() => { setEditToken(ctxToken.token); setCtxToken(null); }}
            onToggleHidden={() => {
              updateToken.mutate({ tokenId: ctxToken.token.id, data: { hiddenFromPlayers: !ctxToken.token.hiddenFromPlayers } });
              setCtxToken(null);
            }}
            onDuplicate={() => { duplicateToken(ctxToken.token); setCtxToken(null); }}
            onDelete={() => { deleteToken.mutate({ tokenId: ctxToken.token.id }); setCtxToken(null); }}
          />
        )}
      </div>

      {editToken && (
        <EditTokenDialog token={editToken} onClose={() => setEditToken(null)} />
      )}

      {editLoot && (
        <EditLootDialog
          cache={editLoot}
          onClose={() => setEditLoot(null)}
          onSave={(updated) => {
            persistLootCaches(
              map.lootCaches.map((c) => (c.id === updated.id ? updated : c)),
            );
            setEditLoot(null);
          }}
          onDelete={() => {
            persistLootCaches(
              map.lootCaches.filter((c) => c.id !== editLoot.id),
            );
            setEditLoot(null);
          }}
        />
      )}
    </div>
  );
}

function EditLootDialog({
  cache,
  onClose,
  onSave,
  onDelete,
}: {
  cache: LootCache;
  onClose: () => void;
  onSave: (cache: LootCache) => void;
  onDelete: () => void;
}) {
  const [label, setLabel] = useState(cache.label);
  const [items, setItems] = useState<LootItem[]>(cache.items);

  const updateItem = (i: number, patch: Partial<LootItem>) =>
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const addItem = () =>
    setItems((prev) => [...prev, { name: "", quantity: 1, value: "" }]);
  const removeItem = (i: number) =>
    setItems((prev) => prev.filter((_, idx) => idx !== i));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gem className="w-4 h-4 text-amber-500" /> Loot Cache
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Label</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Items</Label>
              <Button size="sm" variant="outline" className="h-7 gap-1" onClick={addItem}>
                <Plus className="w-3.5 h-3.5" /> Add
              </Button>
            </div>
            {items.length === 0 && (
              <p className="text-sm text-muted-foreground">No items in this cache.</p>
            )}
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    className="flex-1"
                    placeholder="Item name"
                    value={it.name}
                    onChange={(e) => updateItem(i, { name: e.target.value })}
                  />
                  <Input
                    type="number"
                    className="w-16"
                    min={1}
                    value={it.quantity}
                    onChange={(e) =>
                      updateItem(i, { quantity: parseInt(e.target.value) || 1 })
                    }
                  />
                  <Input
                    className="w-28"
                    placeholder="Value"
                    value={it.value}
                    onChange={(e) => updateItem(i, { value: e.target.value })}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-8 h-8 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() => removeItem(i)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="destructive" className="gap-1" onClick={onDelete}>
            <Trash2 className="w-4 h-4" /> Delete Cache
          </Button>
          <Button
            onClick={() =>
              onSave({
                ...cache,
                label: label.trim() || "Loot",
                items: items
                  .filter((it) => it.name.trim().length > 0)
                  .map((it) => ({
                    name: it.name.trim(),
                    quantity: it.quantity,
                    value: it.value.trim(),
                  })),
              })
            }
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ToolButton({ active, onClick, title, children }: { active: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={cn("h-8 w-8 flex items-center justify-center rounded-md border transition-colors", active ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-muted")}
    >
      {children}
    </button>
  );
}

function hexMetrics(gridSize: number) {
  const R = gridSize / 2;
  return { R, colStep: 1.5 * R, rowStep: Math.sqrt(3) * R };
}

function snapPoint(x: number, y: number, map: GameMap): { x: number; y: number } {
  // Token coordinates are stored as integers; always round so hex math
  // (rowStep = sqrt(3) * R) or odd grid sizes never produce decimals.
  if (!map.gridVisible) return { x: Math.round(x), y: Math.round(y) };
  if (map.gridType === "square") {
    const g = map.gridSize;
    return {
      x: Math.round(Math.floor(x / g) * g + g / 2),
      y: Math.round(Math.floor(y / g) * g + g / 2),
    };
  }
  const { colStep, rowStep } = hexMetrics(map.gridSize);
  const col = Math.round(x / colStep);
  const yOff = (((col % 2) + 2) % 2) * (rowStep / 2);
  const row = Math.round((y - yOff) / rowStep);
  return { x: Math.round(col * colStep), y: Math.round(row * rowStep + yOff) };
}

function buildGrid(map: GameMap) {
  if (!map.gridVisible) return null;
  const lines: React.ReactNode[] = [];
  const stroke = "rgba(148,163,184,0.25)";
  if (map.gridType === "square") {
    for (let x = 0; x <= map.width; x += map.gridSize) {
      lines.push(<Line key={`v${x}`} points={[x, 0, x, map.height]} stroke={stroke} strokeWidth={1} />);
    }
    for (let y = 0; y <= map.height; y += map.gridSize) {
      lines.push(<Line key={`h${y}`} points={[0, y, map.width, y]} stroke={stroke} strokeWidth={1} />);
    }
  } else {
    const { R, colStep, rowStep } = hexMetrics(map.gridSize);
    for (let col = 0; col * colStep <= map.width + colStep; col++) {
      const cx = col * colStep;
      const yOff = (col % 2) * (rowStep / 2);
      for (let row = 0; row * rowStep + yOff <= map.height + rowStep; row++) {
        const cy = row * rowStep + yOff;
        const pts: number[] = [];
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 180) * (60 * i);
          pts.push(cx + R * Math.cos(angle), cy + R * Math.sin(angle));
        }
        lines.push(<Line key={`hex${col}-${row}`} points={pts} stroke={stroke} strokeWidth={1} closed />);
      }
    }
  }
  return <>{lines}</>;
}

function DrawingShapeView({ shape, onClick, eraser }: { shape: DrawingShape; onClick?: () => void; eraser?: boolean }) {
  const common = {
    stroke: shape.color,
    strokeWidth: shape.strokeWidth,
    onClick,
    onTap: onClick,
    listening: !!eraser,
  };
  if (shape.tool === "fill") {
    return <Line points={shape.points} {...common} closed fill={shape.color} opacity={0.45} lineCap="round" lineJoin="round" tension={0.3} />;
  }
  if (shape.tool === "pen" || shape.tool === "line") {
    return <Line points={shape.points} {...common} lineCap="round" lineJoin="round" tension={shape.tool === "pen" ? 0.3 : 0} />;
  }
  if (shape.tool === "rect") {
    return <Rect x={shape.x} y={shape.y} width={shape.width} height={shape.height} fill={shape.filled ? shape.color : undefined} {...common} />;
  }
  if (shape.tool === "circle") {
    return <Circle x={shape.x} y={shape.y} radius={shape.radius} fill={shape.filled ? shape.color : undefined} {...common} />;
  }
  if (shape.tool === "text") {
    return <Text x={shape.x} y={shape.y} text={shape.text} fontSize={shape.fontSize ?? 20} fontStyle="bold" fill={shape.color} onClick={onClick} onTap={onClick} listening={!!eraser} />;
  }
  return null;
}

function TokenContextMenu({ data, onClose, onEdit, onToggleHidden, onDuplicate, onDelete }: {
  data: { token: MapToken; x: number; y: number };
  onClose: () => void;
  onEdit: () => void;
  onToggleHidden: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div className="fixed z-50 bg-popover border border-border rounded-md shadow-lg py-1 w-44 text-sm" style={{ left: data.x, top: data.y }}>
        <div className="px-3 py-1.5 font-semibold border-b border-border truncate">{data.token.name}</div>
        <button className="w-full text-left px-3 py-1.5 hover:bg-muted" onClick={onEdit}>Edit HP / Conditions</button>
        <button className="w-full text-left px-3 py-1.5 hover:bg-muted flex items-center gap-2" onClick={onDuplicate}>
          <Copy className="w-3.5 h-3.5" /> Duplicate
        </button>
        <button className="w-full text-left px-3 py-1.5 hover:bg-muted" onClick={onToggleHidden}>
          {data.token.hiddenFromPlayers ? "Show to players" : "Hide from players"}
        </button>
        <button className="w-full text-left px-3 py-1.5 hover:bg-muted text-destructive" onClick={onDelete}>Remove token</button>
      </div>
    </>
  );
}

function EditTokenDialog({ token, onClose }: { token: MapToken; onClose: () => void }) {
  const updateToken = useUpdateMapToken();
  const [name, setName] = useState(token.name);
  const [currentHp, setCurrentHp] = useState(token.currentHp?.toString() ?? "");
  const [maxHp, setMaxHp] = useState(token.maxHp?.toString() ?? "");
  const [size, setSize] = useState(token.size);
  const [conditions, setConditions] = useState<string[]>(token.conditions);

  const toggleCondition = (c: string) => {
    setConditions((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const save = () => {
    updateToken.mutate({
      tokenId: token.id,
      data: {
        name,
        currentHp: currentHp === "" ? null : parseInt(currentHp),
        maxHp: maxHp === "" ? null : parseInt(maxHp),
        size,
        conditions,
      },
    }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Edit Token</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label>Current HP</Label><Input type="number" value={currentHp} onChange={(e) => setCurrentHp(e.target.value)} /></div>
            <div className="space-y-1"><Label>Max HP</Label><Input type="number" value={maxHp} onChange={(e) => setMaxHp(e.target.value)} /></div>
            <div className="space-y-1"><Label>Size</Label><Input type="number" min={1} max={4} value={size} onChange={(e) => setSize(parseInt(e.target.value) || 1)} /></div>
          </div>
          <div className="space-y-2">
            <Label>Conditions</Label>
            <div className="grid grid-cols-3 gap-2">
              {CONDITIONS.map((c) => (
                <label key={c} className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <Checkbox checked={conditions.includes(c)} onCheckedChange={() => toggleCondition(c)} />
                  {c}
                </label>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={updateToken.isPending}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateMapDialog({ sessionId, onCreated }: { sessionId: string; onCreated: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [gridType, setGridType] = useState<"square" | "hex">("square");
  const createMap = useCreateMap();

  const handleCreate = () => {
    if (!name.trim()) return;
    createMap.mutate({ sessionId, data: { name: name.trim(), gridType } }, {
      onSuccess: (created) => { onCreated(created.id); setOpen(false); setName(""); },
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="h-8 gap-1"><Plus className="w-4 h-4" /> New Map</Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Create Battle Map</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1"><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="The Goblin Cave" /></div>
          <div className="space-y-1">
            <Label>Grid Type</Label>
            <Select value={gridType} onValueChange={(v) => setGridType(v as "square" | "hex")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="square">Square</SelectItem>
                <SelectItem value="hex">Hex</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleCreate} disabled={!name.trim() || createMap.isPending}>Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function GridControls({ map, updateMap }: { map: GameMap; updateMap: ReturnType<typeof useUpdateMap> }) {
  return (
    <div className="flex items-center gap-1">
      <Select value={map.gridType} onValueChange={(v) => updateMap.mutate({ mapId: map.id, data: { gridType: v as "square" | "hex" } })}>
        <SelectTrigger className="h-8 w-20 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="square">Square</SelectItem>
          <SelectItem value="hex">Hex</SelectItem>
        </SelectContent>
      </Select>
      <div className="flex items-center gap-1 w-24 px-1">
        <Slider value={[map.gridSize]} min={32} max={128} step={4} onValueChange={(v) => updateMap.mutate({ mapId: map.id, data: { gridSize: v[0] } })} />
      </div>
    </div>
  );
}

function BackgroundUpload({ map, updateMap }: { map: GameMap; updateMap: ReturnType<typeof useUpdateMap> }) {
  const base = import.meta.env.BASE_URL;
  const { uploadFile, isUploading } = useUpload({
    basePath: `${base}api/storage`,
    onSuccess: (res) => updateMap.mutate({ mapId: map.id, data: { backgroundUrl: res.objectPath } }),
  });
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) uploadFile(f);
          e.target.value = "";
        }}
      />
      <Button variant="outline" size="sm" className="h-8 gap-1" disabled={isUploading} onClick={() => inputRef.current?.click()}>
        <ImagePlus className="w-4 h-4" /> {isUploading ? "Uploading..." : "Background"}
      </Button>
    </>
  );
}

const ALL_FILTER = "__all__";

function MonsterPicker({ onPick, disabled }: { onPick: (entry: CompendiumEntry) => void; disabled?: boolean }) {
  const [search, setSearch] = useState("");
  const [cr, setCr] = useState<string>(ALL_FILTER);
  const [type, setType] = useState<string>(ALL_FILTER);

  const params: ListCompendiumParams = useMemo(() => {
    const p: ListCompendiumParams = {};
    if (search.trim()) p.search = search.trim();
    if (cr !== ALL_FILTER) p.challengeRating = Number(cr);
    if (type !== ALL_FILTER) p.monsterType = type;
    return p;
  }, [search, cr, type]);

  const { list, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteCompendium("monsters", params);
  const { data: facets } = useGetCompendiumFacets("monsters");
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useInfiniteScrollSentinel({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    rootRef: scrollRef,
  });

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search monsters..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8 h-9"
        />
      </div>
      <div className="flex gap-2">
        <Select value={cr} onValueChange={setCr}>
          <SelectTrigger className="h-8 text-xs flex-1"><SelectValue placeholder="CR" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_FILTER}>All CR</SelectItem>
            {(facets?.challengeRatings ?? []).map((c) => (
              <SelectItem key={c} value={String(c)}>CR {c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="h-8 text-xs flex-1"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_FILTER}>All types</SelectItem>
            {(facets?.monsterTypes ?? []).map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div ref={scrollRef} className="space-y-1.5 max-h-72 overflow-y-auto">
        {isLoading ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Loading...</p>
        ) : list.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No monsters found.</p>
        ) : list.map((entry) => {
          const data = (entry.data ?? {}) as Record<string, unknown>;
          const img = monsterImageUrl(data);
          const hitPoints = typeof data.hitPoints === "number" ? data.hitPoints : undefined;
          return (
            <button
              key={`${entry.source}:${entry.id}`}
              onClick={() => onPick(entry)}
              disabled={disabled}
              className="w-full flex items-center gap-3 p-2 rounded-md border border-border hover:bg-muted text-left disabled:opacity-50"
            >
              {img ? (
                <AssetImage src={img} alt={entry.name} className="w-10 h-10 rounded-full object-cover shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-bold text-white" style={{ backgroundColor: MONSTER_ENEMY_COLOR }}>
                  {entry.name.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{entry.name}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
                  {entry.monsterType && <span>{entry.monsterType}</span>}
                  {typeof entry.challengeRating === "number" && <span>· CR {entry.challengeRating}</span>}
                  {hitPoints != null && <span>· {hitPoints} HP</span>}
                </div>
              </div>
              {entry.source === "homebrew" && <Badge variant="default" className="shrink-0">Homebrew</Badge>}
            </button>
          );
        })}
        {hasNextPage && (
          <div ref={sentinelRef} className="flex justify-center py-3 text-muted-foreground">
            {isFetchingNextPage && <span className="text-xs">Loading more...</span>}
          </div>
        )}
      </div>
    </div>
  );
}

function AddTokenDialog({ map, partyCharacters }: { map: GameMap; partyCharacters?: Character[] }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"character" | "monster" | "custom">("character");
  const [name, setName] = useState("");
  const [color, setColor] = useState("#b91c1c");
  const [hp, setHp] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const base = import.meta.env.BASE_URL;
  const addToken = useAddMapToken();
  const { uploadFile, isUploading } = useUpload({
    basePath: `${base}api/storage`,
    onSuccess: (res) => setImageUrl(res.objectPath),
  });
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => { setName(""); setColor("#b91c1c"); setHp(""); setImageUrl(null); };

  const addMonsterToken = (entry: CompendiumEntry) => {
    const data = (entry.data ?? {}) as Record<string, unknown>;
    const hitPoints = typeof data.hitPoints === "number" ? data.hitPoints : undefined;
    addToken.mutate({
      mapId: map.id,
      data: {
        name: entry.name,
        color: MONSTER_ENEMY_COLOR,
        imageUrl: monsterImageUrl(data),
        size: monsterSizeToTokenSize(data.size),
        x: Math.round(map.width / 2),
        y: Math.round(map.height / 2),
        currentHp: hitPoints,
        maxHp: hitPoints,
        hiddenFromPlayers: true,
      },
    }, { onSuccess: () => setOpen(false) });
  };

  const addCharacterToken = (c: Character) => {
    addToken.mutate({
      mapId: map.id,
      data: {
        name: c.name,
        characterId: c.id,
        imageUrl: c.portraitUrl ?? undefined,
        x: Math.round(map.width / 2),
        y: Math.round(map.height / 2),
        currentHp: c.currentHp,
        maxHp: c.maxHp,
        color: "#2563eb",
      },
    }, { onSuccess: () => setOpen(false) });
  };

  const addCustom = () => {
    if (!name.trim()) return;
    addToken.mutate({
      mapId: map.id,
      data: {
        name: name.trim(),
        color,
        imageUrl: imageUrl ?? undefined,
        x: Math.round(map.width / 2),
        y: Math.round(map.height / 2),
        currentHp: hp ? parseInt(hp) : undefined,
        maxHp: hp ? parseInt(hp) : undefined,
      },
    }, { onSuccess: () => { setOpen(false); reset(); } });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1"><UserPlus className="w-4 h-4" /> Token</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Add Token</DialogTitle></DialogHeader>
        <div className="flex gap-2 mb-3">
          <Button variant={mode === "character" ? "default" : "outline"} size="sm" onClick={() => setMode("character")}>Party Member</Button>
          <Button variant={mode === "monster" ? "default" : "outline"} size="sm" onClick={() => setMode("monster")}>Monster</Button>
          <Button variant={mode === "custom" ? "default" : "outline"} size="sm" onClick={() => setMode("custom")}>Custom</Button>
        </div>
        {mode === "monster" ? (
          <MonsterPicker onPick={addMonsterToken} disabled={addToken.isPending} />
        ) : mode === "character" ? (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {partyCharacters && partyCharacters.length > 0 ? partyCharacters.map((c) => (
              <button key={c.id} onClick={() => addCharacterToken(c)} className="w-full flex items-center gap-3 p-2 rounded-md border border-border hover:bg-muted text-left">
                {c.portraitUrl ? (
                  <AssetImage src={c.portraitUrl} alt={c.name} className="w-10 h-10 rounded-full object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-bold">{c.name.slice(0, 1)}</div>
                )}
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{c.race} {c.className} · HP {c.currentHp}/{c.maxHp}</div>
                </div>
              </button>
            )) : <p className="text-sm text-muted-foreground">No party characters available.</p>}
          </div>
        ) : (
          <div className="space-y-4 py-1">
            <div className="space-y-1"><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Goblin Archer" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>HP</Label><Input type="number" value={hp} onChange={(e) => setHp(e.target.value)} /></div>
              <div className="space-y-1">
                <Label>Color</Label>
                <div className="flex gap-1 flex-wrap">
                  {COLORS.map((c) => (
                    <button key={c} onClick={() => setColor(c)} className={cn("w-6 h-6 rounded-full border", color === c ? "ring-2 ring-primary" : "border-border")} style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Image (optional)</Label>
              <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile(f); e.target.value = ""; }} />
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" disabled={isUploading} onClick={() => inputRef.current?.click()}>{isUploading ? "Uploading..." : "Upload"}</Button>
                {imageUrl && <AssetImage src={imageUrl} alt="token" className="w-8 h-8 rounded-full object-cover" />}
              </div>
            </div>
          </div>
        )}
        {mode === "custom" && (
          <DialogFooter>
            <Button onClick={addCustom} disabled={!name.trim() || addToken.isPending}>Add Token</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
