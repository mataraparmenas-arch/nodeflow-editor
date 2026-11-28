import { useEffect, useRef, useState } from "react";
import { GraphEdge, GraphNode, nodeMeta } from "../nodes/nodeTypes";
import { portY } from "./NodeCard";
import { Viewport } from "../store/graphStore";
interface Props {
  nodes: Record<string, GraphNode>;
  edges: Record<string, GraphEdge>;
  viewport: Viewport;
  size: { width: number; height: number };
  selectedEdge: string | null;
  activeNodeId: string | null;
  connecting: any;
  onEdgeClick: (id: string, alt: boolean) => void;
}
export default function EdgeLayer({
  nodes,
  edges,
  viewport,
  size,
  selectedEdge,
  activeNodeId,
  connecting,
  onEdgeClick,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const paths = useRef<{ id: string; pts: number[][] }[]>([]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(size.width * dpr);
    const pixelHeight = Math.round(size.height * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    canvas.style.width = `${size.width}px`;
    canvas.style.height = `${size.height}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    const list: { id: string; pts: number[][] }[] = [];
    const toScreen = (x: number, y: number) => [
      (x + viewport.x) * viewport.zoom,
      (y + viewport.y) * viewport.zoom,
    ];
    Object.values(edges).forEach((e) => {
      const a = nodes[e.fromNode],
        b = nodes[e.toNode];
      if (!a || !b) return;
      const x1 = a.x + nodeMeta[a.type].width,
        y1 = a.y + portY(a, e.fromPort) + 10;
      const x2 = b.x,
        y2 = b.y + portY(b, e.toPort) + 10;
      const [sx, sy] = toScreen(x1, y1),
        [ex, ey] = toScreen(x2, y2);
      if (
        Math.max(sx, ex) < -120 ||
        Math.min(sx, ex) > size.width + 120 ||
        Math.max(sy, ey) < -80 ||
        Math.min(sy, ey) > size.height + 80
      )
        return;
      const curve = Math.max(48, Math.abs(ex - sx) * 0.45);
      const color = e.kind === "exec" ? "#36a8e8" : "#ff805e";
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + curve, sy, ex - curve, ey, ex, ey);
      const flowing = e.fromNode === activeNodeId;
      const emphasized = selectedEdge === e.id || hoveredEdge === e.id;
      ctx.strokeStyle = emphasized ? "#fff" : flowing ? "#7df2a6" : color;
      ctx.lineWidth = (emphasized ? 3.5 : flowing ? 3.5 : 2.5) * viewport.zoom;
      ctx.lineCap = "round";
      ctx.shadowColor = flowing ? "#52eb8b" : color;
      ctx.shadowBlur = emphasized || flowing ? 12 : 4;
      if (flowing) ctx.setLineDash([7, 5]);
      ctx.stroke();
      if (flowing) ctx.setLineDash([]);
      ctx.shadowBlur = 0;
      list.push({
        id: e.id,
        pts: [
          [sx, sy],
          [sx + curve, sy],
          [ex - curve, ey],
          [ex, ey],
        ],
      });
    });
    if (connecting) {
      const n = nodes[connecting.nodeId];
      if (n) {
        const [sx, sy] = toScreen(
          n.x +
            (connecting.direction === "output" ? nodeMeta[n.type].width : 0),
          n.y + portY(n, connecting.portId) + 10,
        );
        const [ex, ey] = toScreen(connecting.x, connecting.y);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        const c = Math.max(48, Math.abs(ex - sx) * 0.45);
        ctx.bezierCurveTo(sx + c, sy, ex - c, ey, ex, ey);
        ctx.strokeStyle = connecting.kind === "exec" ? "#36a8e8" : "#ff805e";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    paths.current = list;
  }, [
    nodes,
    edges,
    viewport,
    size,
    selectedEdge,
    activeNodeId,
    hoveredEdge,
    connecting,
  ]);
  const hitTest = (x: number, y: number) => {
    for (const p of paths.current) {
      const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p.pts;
      const xs = [x0, x1, x2, x3],
        ys = [y0, y1, y2, y3];
      if (
        x < Math.min(...xs) - 12 ||
        x > Math.max(...xs) + 12 ||
        y < Math.min(...ys) - 12 ||
        y > Math.max(...ys) + 12
      )
        continue;
      let best = Infinity;
      for (let t = 0; t <= 1; t += 0.04) {
        const mt = 1 - t,
          px =
            mt * mt * mt * x0 +
            3 * mt * mt * t * x1 +
            3 * mt * t * t * x2 +
            t * t * t * x3,
          py =
            mt * mt * mt * y0 +
            3 * mt * mt * t * y1 +
            3 * mt * t * t * y2 +
            t * t * t * y3;
        best = Math.min(best, Math.hypot(px - x, py - y));
      }
      if (best < 10) return p.id;
    }
    return null;
  };
  const onClick = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const id = hitTest(e.clientX - r.left, e.clientY - r.top);
    if (id) onEdgeClick(id, e.altKey);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const id = hitTest(e.clientX - r.left, e.clientY - r.top);
    setHoveredEdge((current) => (current === id ? current : id));
  };
  return (
    <canvas
      ref={ref}
      className="edge-canvas"
      onClick={onClick}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setHoveredEdge(null)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
