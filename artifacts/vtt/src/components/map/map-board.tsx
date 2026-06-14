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
  useDuplicateMapToken,
  useListMonsters,
  useGenerateMonsterImage,
  useCreateMonster,
  useUpdateMonster,
  useDeleteMonster,
  getListMapsQueryKey,
  getGetMapQueryKey,
  getListMonstersQueryKey,
} from "@workspace/api-client-react";
import type {
  GameMap,
  MapToken,
  DrawingShape,
  DrawingShapeTool,
  Character,
  Monster,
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
  Skull,
  Search,
  Wand2,
  Copy,
  Pencil,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { useHtmlImage, resolveAssetUrl } from "./use-html-image";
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

  useEffect(() => {
    if (!maps || maps.length === 0) {
      setActiveMapId(null);
      return;
    }
    if (activeMapId && maps.some((m) => m.id === activeMapId)) return;
    const active = maps.find((m) => m.isActive) ?? maps[0];
    setActiveMapId(active.id);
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
  });

  const [draft, setDraft] = useState<DrawingShape | null>(null);
  const [fogDraft, setFogDraft] = useState<{ x: number; y: number; radius: number }[] | null>(null);
  const isDrawing = useRef(false);
  const lastFog = useRef<{ x: number; y: number } | null>(null);

  const [ctxToken, setCtxToken] = useState<{ token: MapToken; x: number; y: number } | null>(null);
  const [editToken, setEditToken] = useState<MapToken | null>(null);

  const bgImage = useHtmlImage(map.backgroundUrl);

  const updateMap = useUpdateMap();
  const updateToken = useUpdateMapToken();
  const deleteToken = useDeleteMapToken();
  const duplicateToken = useDuplicateMapToken();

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
                <DropdownMenuCheckboxItem checked={layers.fog} onCheckedChange={(v) => setLayers((p) => ({ ...p, fog: !!v }))}>Fog</DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <GridControls map={map} updateMap={updateMap} />
            <BackgroundUpload map={map} updateMap={updateMap} />
            <AddTokenDialog map={map} partyCharacters={partyCharacters} />
            <MonsterLibraryDialog map={map} />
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
            onDuplicate={() => { duplicateToken.mutate({ tokenId: ctxToken.token.id }); setCtxToken(null); }}
            onToggleHidden={() => {
              updateToken.mutate({ tokenId: ctxToken.token.id, data: { hiddenFromPlayers: !ctxToken.token.hiddenFromPlayers } });
              setCtxToken(null);
            }}
            onDelete={() => { deleteToken.mutate({ tokenId: ctxToken.token.id }); setCtxToken(null); }}
          />
        )}
      </div>

      {editToken && (
        <EditTokenDialog token={editToken} onClose={() => setEditToken(null)} />
      )}
    </div>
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

function TokenContextMenu({ data, onClose, onEdit, onDuplicate, onToggleHidden, onDelete }: {
  data: { token: MapToken; x: number; y: number };
  onClose: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onToggleHidden: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div className="fixed z-50 bg-popover border border-border rounded-md shadow-lg py-1 w-44 text-sm" style={{ left: data.x, top: data.y }}>
        <div className="px-3 py-1.5 font-semibold border-b border-border truncate">{data.token.name}</div>
        <button className="w-full text-left px-3 py-1.5 hover:bg-muted" onClick={onEdit}>Edit HP / Conditions</button>
        <button className="w-full text-left px-3 py-1.5 hover:bg-muted flex items-center gap-2" onClick={onDuplicate}><Copy className="w-3.5 h-3.5" /> Duplicate token</button>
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

function AddTokenDialog({ map, partyCharacters }: { map: GameMap; partyCharacters?: Character[] }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"character" | "custom">("character");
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
          <Button variant={mode === "custom" ? "default" : "outline"} size="sm" onClick={() => setMode("custom")}>Custom / Monster</Button>
        </div>
        {mode === "character" ? (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {partyCharacters && partyCharacters.length > 0 ? partyCharacters.map((c) => (
              <button key={c.id} onClick={() => addCharacterToken(c)} className="w-full flex items-center gap-3 p-2 rounded-md border border-border hover:bg-muted text-left">
                {c.portraitUrl ? (
                  <img src={resolveAssetUrl(c.portraitUrl)} alt={c.name} className="w-10 h-10 rounded-full object-cover" />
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
                {imageUrl && <img src={resolveAssetUrl(imageUrl)} alt="token" className="w-8 h-8 rounded-full object-cover" />}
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

function MonsterLibraryDialog({ map }: { map: GameMap }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"library" | "create">("library");
  const [editing, setEditing] = useState<Monster | null>(null);
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();

  const { data: monsters, isLoading } = useListMonsters({
    query: { enabled: open, queryKey: getListMonstersQueryKey() },
  });
  const addToken = useAddMapToken();
  const deleteMonster = useDeleteMonster();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListMonstersQueryKey() });

  const addToMap = (m: Monster) => {
    addToken.mutate({
      mapId: map.id,
      data: {
        name: m.name,
        color: m.color,
        imageUrl: m.imageUrl ?? undefined,
        size: m.size,
        x: Math.round(map.width / 2),
        y: Math.round(map.height / 2),
        currentHp: m.maxHp ?? undefined,
        maxHp: m.maxHp ?? undefined,
      },
    });
  };

  const filtered = (monsters ?? []).filter((m) =>
    m.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const openCreate = () => { setEditing(null); setView("create"); };
  const openEdit = (m: Monster) => { setEditing(m); setView("create"); };
  const backToLibrary = () => { setEditing(null); setView("library"); };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) backToLibrary(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1"><Skull className="w-4 h-4" /> Monsters</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Monster Library</DialogTitle>
        </DialogHeader>
        {view === "library" ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search monsters..." className="pl-8" />
              </div>
              <Button size="sm" className="gap-1" onClick={openCreate}><Plus className="w-4 h-4" /> New Monster</Button>
            </div>
            {isLoading ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Loading library...</p>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                {(monsters?.length ?? 0) === 0 ? "Your library is empty. Create a monster to reuse it across any session." : "No monsters match your search."}
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-96 overflow-y-auto">
                {filtered.map((m) => (
                  <div key={m.id} className="border border-border rounded-md p-2 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      {m.imageUrl ? (
                        <img src={resolveAssetUrl(m.imageUrl)} alt={m.name} className="w-10 h-10 rounded-md object-cover shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-md flex items-center justify-center font-bold text-white shrink-0" style={{ backgroundColor: m.color }}>{m.name.slice(0, 1)}</div>
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-sm truncate">{m.name}</div>
                        <div className="text-xs text-muted-foreground">{m.maxHp ? `HP ${m.maxHp}` : "—"} · Size {m.size}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" className="h-7 flex-1 gap-1 text-xs" disabled={addToken.isPending} onClick={() => addToMap(m)}>
                        <Plus className="w-3.5 h-3.5" /> Add
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(m)} title="Edit"><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" disabled={deleteMonster.isPending} onClick={() => deleteMonster.mutate({ monsterId: m.id }, { onSuccess: invalidate })} title="Delete"><Trash2 className="w-3.5 h-3.5" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <MonsterForm
            monster={editing}
            onDone={() => { invalidate(); backToLibrary(); }}
            onCancel={backToLibrary}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function MonsterForm({ monster, onDone, onCancel }: { monster: Monster | null; onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState(monster?.name ?? "");
  const [color, setColor] = useState(monster?.color ?? "#b91c1c");
  const [size, setSize] = useState(monster?.size ?? 1);
  const [maxHp, setMaxHp] = useState(monster?.maxHp?.toString() ?? "");
  const [description, setDescription] = useState(monster?.description ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(monster?.imageUrl ?? null);
  const [source, setSource] = useState<"ai" | "upload">(monster?.source === "upload" ? "upload" : "ai");
  const [prompt, setPrompt] = useState("");

  const base = import.meta.env.BASE_URL;
  const createMonster = useCreateMonster();
  const updateMonster = useUpdateMonster();
  const generateImage = useGenerateMonsterImage();
  const { uploadFile, isUploading } = useUpload({
    basePath: `${base}api/storage`,
    onSuccess: (res) => { setImageUrl(res.objectPath); setSource("upload"); },
  });
  const inputRef = useRef<HTMLInputElement>(null);

  const generate = () => {
    if (!prompt.trim()) return;
    generateImage.mutate({ data: { description: prompt.trim() } }, {
      onSuccess: (res) => { setImageUrl(res.imageUrl); setSource("ai"); },
    });
  };

  const save = () => {
    if (!name.trim()) return;
    if (monster) {
      updateMonster.mutate({
        monsterId: monster.id,
        data: {
          name: name.trim(),
          color,
          size,
          maxHp: maxHp === "" ? null : parseInt(maxHp),
          description: description.trim() === "" ? null : description.trim(),
          imageUrl,
        },
      }, { onSuccess: onDone });
    } else {
      createMonster.mutate({
        data: {
          name: name.trim(),
          color,
          size,
          maxHp: maxHp === "" ? undefined : parseInt(maxHp),
          description: description.trim() === "" ? undefined : description.trim(),
          imageUrl: imageUrl ?? undefined,
          source,
        },
      }, { onSuccess: onDone });
    }
  };

  const isSaving = createMonster.isPending || updateMonster.isPending;

  return (
    <div className="space-y-4 py-1">
      <div className="flex items-start gap-4">
        <div className="shrink-0">
          {imageUrl ? (
            <img src={resolveAssetUrl(imageUrl)} alt="monster" className="w-24 h-24 rounded-md object-cover border border-border" />
          ) : (
            <div className="w-24 h-24 rounded-md flex items-center justify-center font-bold text-2xl text-white border border-border" style={{ backgroundColor: color }}>{name.slice(0, 1) || "?"}</div>
          )}
        </div>
        <div className="flex-1 space-y-2">
          <Label>Generate token art with AI</Label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A snarling goblin warrior with rusty armor and a crooked dagger"
            className="w-full text-sm rounded-md border border-input bg-background px-3 py-2 min-h-[60px] resize-none"
          />
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" className="gap-1" disabled={!prompt.trim() || generateImage.isPending} onClick={generate}>
              {generateImage.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              {generateImage.isPending ? "Generating..." : "Generate"}
            </Button>
            <span className="text-xs text-muted-foreground">or</span>
            <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile(f); e.target.value = ""; }} />
            <Button type="button" size="sm" variant="outline" className="gap-1" disabled={isUploading} onClick={() => inputRef.current?.click()}>
              <ImagePlus className="w-4 h-4" /> {isUploading ? "Uploading..." : "Upload"}
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <Label>Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Goblin" />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1"><Label>Max HP</Label><Input type="number" value={maxHp} onChange={(e) => setMaxHp(e.target.value)} placeholder="7" /></div>
        <div className="space-y-1"><Label>Size</Label><Input type="number" min={1} max={4} value={size} onChange={(e) => setSize(parseInt(e.target.value) || 1)} /></div>
        <div className="space-y-1">
          <Label>Color</Label>
          <div className="flex gap-1 flex-wrap">
            {COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} className={cn("w-6 h-6 rounded-full border", color === c ? "ring-2 ring-primary" : "border-border")} style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <Label>Notes (optional)</Label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tactics, abilities, or anything you want to remember."
          className="w-full text-sm rounded-md border border-input bg-background px-3 py-2 min-h-[50px] resize-none"
        />
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button onClick={save} disabled={!name.trim() || isSaving}>{monster ? "Save Changes" : "Save to Library"}</Button>
      </DialogFooter>
    </div>
  );
}
