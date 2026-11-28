import { useEffect, useMemo, useRef } from "react";
import { GraphNode, nodeMeta } from "../nodes/nodeTypes";
import { Viewport } from "../store/graphStore";

export default function Minimap({
  nodes,
  viewport,
  size,
  onJump,
}: {
  nodes: Record<string, GraphNode>;
  viewport: Viewport;
  size: { width: number; height: number };
  onJump: (v: Viewport) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bounds = useMemo(() => {
    const list = Object.values(nodes);
    if (!list.length) return { minX: -400, minY: -300, maxX: 400, maxY: 300 };
    return {
      minX: Math.min(...list.map((n) => n.x)) - 130,
      minY: Math.min(...list.map((n) => n.y)) - 120,
      maxX: Math.max(...list.map((n) => n.x + nodeMeta[n.type].width)) + 130,
      maxY: Math.max(...list.map((n) => n.y + 190)) + 120,
    };
  }, [nodes]);
  const width = 196,
    height = 128;
  const scale = Math.min(
    (width - 20) / (bounds.maxX - bounds.minX),
    (height - 20) / (bounds.maxY - bounds.minY),
  );
  const offsetX = (width - (bounds.maxX - bounds.minX) * scale) / 2,
    offsetY = (height - (bounds.maxY - bounds.minY) * scale) / 2;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = width * dpr;
    const pixelHeight = height * dpr;
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#151a20";
    ctx.fillRect(0, 0, width, height);
    const colors: Record<string, string> = {
      comparator: "#e94b4b",
      if: "#30a65b",
      print: "#a43fc2",
      loop: "#30a65b",
      operator: "#24a69d",
      number: "#d58b1a",
      string: "#d58b1a",
    };
    for (const n of Object.values(nodes)) {
      ctx.fillStyle = colors[n.type] ?? "#8b929c";
      ctx.globalAlpha = 0.85;
      ctx.fillRect(
        offsetX + (n.x - bounds.minX) * scale,
        offsetY + (n.y - bounds.minY) * scale,
        Math.max(3, nodeMeta[n.type].width * scale),
        Math.max(3, 145 * scale),
      );
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#d3e8ff";
    ctx.lineWidth = 1;
    ctx.strokeRect(
      offsetX + (-viewport.x - bounds.minX) * scale,
      offsetY + (-viewport.y - bounds.minY) * scale,
      (size.width / viewport.zoom) * scale,
      (size.height / viewport.zoom) * scale,
    );
  }, [nodes, viewport, size, bounds, scale, offsetX, offsetY]);

  return (
    <div className="minimap">
      <div className="mini-title">
        MINIMAP <span>{Object.keys(nodes).length} nodes</span>
      </div>
      <canvas
        ref={canvasRef}
        className="minimap-canvas"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const wx = (e.clientX - r.left - offsetX) / scale + bounds.minX;
          const wy = (e.clientY - r.top - offsetY) / scale + bounds.minY;
          onJump({
            x: size.width / (2 * viewport.zoom) - wx,
            y: size.height / (2 * viewport.zoom) - wy,
            zoom: viewport.zoom,
          });
        }}
      />
    </div>
  );
}
