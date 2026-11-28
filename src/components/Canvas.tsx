import { useEffect, useMemo, useRef, useState } from "react";
import { GraphNode, NodeKind, nodeMeta, portsFor } from "../nodes/nodeTypes";
import { useGraphStore, Viewport } from "../store/graphStore";
import NodeCard, { nodeHeight } from "./NodeCard";
import EdgeLayer from "./EdgeLayer";
import Minimap from "./Minimap";
import { Minus, Plus, LocateFixed, MousePointer2 } from "lucide-react";
import { SpatialIndex } from "../lib/spatialIndex";
interface Props {
  onFps: (n: number) => void;
  sidebarOpen: boolean;
}
export default function Canvas({ onFps, sidebarOpen }: Props) {
  const nodes = useGraphStore((s) => s.nodes),
    edges = useGraphStore((s) => s.edges),
    viewport = useGraphStore((s) => s.viewport),
    setViewport = useGraphStore((s) => s.setViewport),
    selected = useGraphStore((s) => s.selected),
    setSelection = useGraphStore((s) => s.setSelection),
    selectedEdge = useGraphStore((s) => s.selectedEdge),
    activeNodeId = useGraphStore((s) => s.activeNodeId),
    setSelectedEdge = useGraphStore((s) => s.setSelectedEdge),
    connecting = useGraphStore((s) => s.connecting),
    setConnecting = useGraphStore((s) => s.setConnecting),
    addNode = useGraphStore((s) => s.addNode),
    connect = useGraphStore((s) => s.connect),
    deleteEdge = useGraphStore((s) => s.deleteEdge),
    moveNodes = useGraphStore((s) => s.moveNodes),
    recordSnapshot = useGraphStore((s) => s.recordSnapshot),
    grid = useGraphStore((s) => s.grid),
    snap = useGraphStore((s) => s.snap),
    toggleSnap = useGraphStore((s) => s.toggleSnap);
  const root = useRef<HTMLDivElement>(null),
    [size, setSize] = useState({ width: 900, height: 700 }),
    [selectionBox, setSelectionBox] = useState<null | {
      x: number;
      y: number;
      w: number;
      h: number;
    }>(null),
    [context, setContext] = useState<null | {
      x: number;
      y: number;
      worldX: number;
      worldY: number;
    }>(null);
  const spatial = useRef(new SpatialIndex()),
    reconnectRef = useRef<string | null>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver((es) => {
      const r = es[0].contentRect;
      setSize({ width: r.width, height: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    let frames = 0,
      last = performance.now(),
      id = 0;
    const tick = (t: number) => {
      frames++;
      if (t - last >= 500) {
        const f = Math.round((frames * 1000) / (t - last));
        onFps(f);
        frames = 0;
        last = t;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [onFps]);
  const world = (cx: number, cy: number) => {
    const r = root.current!.getBoundingClientRect();
    return {
      x: (cx - r.left) / viewport.zoom - viewport.x,
      y: (cy - r.top) / viewport.zoom - viewport.y,
    };
  };
  const visible = useMemo(() => {
    spatial.current.sync(nodes);
    const x1 = -viewport.x - 80,
      y1 = -viewport.y - 80,
      x2 = x1 + size.width / viewport.zoom + 160,
      y2 = y1 + size.height / viewport.zoom + 160;
    return spatial.current
      .query(x1, y1, x2, y2)
      .map((id) => nodes[id])
      .filter(
        (n) =>
          n &&
          n.x + nodeMeta[n.type].width > x1 &&
          n.x < x2 &&
          n.y + nodeHeight(n) > y1 &&
          n.y < y2,
      );
  }, [nodes, viewport, size]);
  const startNode = (e: React.PointerEvent, n: GraphNode) => {
    if (document.body.classList.contains("space-pan") || e.button === 1) {
      e.preventDefault();
      const sx = e.clientX,
        sy = e.clientY,
        start = { ...viewport };
      const move = (ev: PointerEvent) =>
        setViewport({
          ...start,
          x: start.x + (ev.clientX - sx) / start.zoom,
          y: start.y + (ev.clientY - sy) / start.zoom,
        });
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      return;
    }
    if (e.button !== 0) return;
    setContext(null);
    const multi = e.shiftKey;
    if (multi) {
      setSelection(
        selected.includes(n.id)
          ? selected.filter((i) => i !== n.id)
          : [...selected, n.id],
      );
      return;
    }
    if (!selected.includes(n.id)) setSelection([n.id]);
    const initial = {
      nodes: useGraphStore.getState().nodes,
      edges: useGraphStore.getState().edges,
    };
    const origin = world(e.clientX, e.clientY);
    const ids = selected.includes(n.id) ? selected : [n.id];
    const start = Object.fromEntries(
      ids.map((id) => {
        const nd = nodes[id];
        return [id, { x: nd.x, y: nd.y }];
      }),
    );
    const move = (ev: PointerEvent) => {
      const curr = world(ev.clientX, ev.clientY),
        dx = curr.x - origin.x,
        dy = curr.y - origin.y;
      const m: Record<string, { x: number; y: number }> = {};
      Object.entries(start).forEach(([id, p]) => {
        let x = p.x + dx,
          y = p.y + dy;
        if (snap) {
          x = Math.round(x / 20) * 20;
          y = Math.round(y / 20) * 20;
        }
        m[id] = { x, y };
      });
      moveNodes(m);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      recordSnapshot(initial);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  const startPort = (e: React.PointerEvent, n: GraphNode, id: string) => {
    const p = portsFor(n).find((p) => p.id === id);
    if (!p) return;
    reconnectRef.current =
      p.direction === "input"
        ? (Object.values(edges).find(
            (edge) => edge.toNode === n.id && edge.toPort === id,
          )?.id ?? null)
        : null;
    const w = world(e.clientX, e.clientY);
    setConnecting({
      nodeId: n.id,
      portId: id,
      kind: p.kind,
      direction: p.direction,
      x: w.x,
      y: w.y,
    });
  };
  const finishPort = (e: React.PointerEvent, n: GraphNode, id: string) => {
    const c = useGraphStore.getState().connecting;
    if (!c) return;
    const target = portsFor(n).find((p) => p.id === id);
    const origin = portsFor(nodes[c.nodeId] ?? n).find(
      (p) => p.id === c.portId,
    );
    if (
      target &&
      origin &&
      n.id !== c.nodeId &&
      target.kind === origin.kind &&
      target.direction !== origin.direction
    ) {
      const out =
        origin.direction === "output"
          ? { node: c.nodeId, port: origin.id }
          : { node: n.id, port: target.id };
      const into =
        origin.direction === "input"
          ? { node: c.nodeId, port: origin.id }
          : { node: n.id, port: target.id };
      connect({
        id: crypto.randomUUID(),
        fromNode: out.node,
        fromPort: out.port,
        toNode: into.node,
        toPort: into.port,
        kind: origin.kind,
      });
      if (reconnectRef.current) deleteEdge(reconnectRef.current);
    }
    reconnectRef.current = null;
    setConnecting(null);
  };
  useEffect(() => {
    if (!connecting) return;
    const move = (e: PointerEvent) => {
      const r = root.current?.getBoundingClientRect();
      if (!r) return;
      setConnecting({
        ...useGraphStore.getState().connecting!,
        x: (e.clientX - r.left) / viewport.zoom - viewport.x,
        y: (e.clientY - r.top) / viewport.zoom - viewport.y,
      });
    };
    const up = (e: PointerEvent) => {
      const c = useGraphStore.getState().connecting;
      if (!c) return;
      const hit = (e.target as HTMLElement)?.closest(".node-card");
      if (!hit) {
        const p = portsFor(nodes[c.nodeId]!).find((p) => p.id === c.portId);
        if (p && p.direction === "input") {
          const w = world(e.clientX, e.clientY);
          const id = addNode("number", w.x, w.y);
          connect({
            id: crypto.randomUUID(),
            fromNode: id,
            fromPort: c.kind === "data" ? "value" : "completed",
            toNode: c.nodeId,
            toPort: p.id,
            kind: c.kind,
          });
        }
      }
      setConnecting(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [connecting, viewport, nodes]);
  const pointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    setContext(null);
    if (
      (e.target as HTMLElement).closest(
        ".node-card,.canvas-control,.minimap,.context-menu",
      )
    )
      return;
    const w = world(e.clientX, e.clientY);
    if (e.shiftKey) {
      const start = { x: e.clientX, y: e.clientY };
      setSelectionBox({ x: w.x, y: w.y, w: 0, h: 0 });
      const move = (ev: PointerEvent) => {
        const q = world(ev.clientX, ev.clientY);
        setSelectionBox({
          x: Math.min(w.x, q.x),
          y: Math.min(w.y, q.y),
          w: Math.abs(q.x - w.x),
          h: Math.abs(q.y - w.y),
        });
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        const box = useGraphStore.getState().selected;
        const b = (
          root.current?.querySelector(".selection-box") as HTMLElement
        )?.getBoundingClientRect();
        if (b) {
          const rr = root.current!.getBoundingClientRect();
          const x1 = (b.left - rr.left) / viewport.zoom - viewport.x,
            x2 = (b.right - rr.left) / viewport.zoom - viewport.x,
            y1 = (b.top - rr.top) / viewport.zoom - viewport.y,
            y2 = (b.bottom - rr.top) / viewport.zoom - viewport.y;
          spatial.current.sync(useGraphStore.getState().nodes);
          const current = useGraphStore.getState().nodes;
          const ids = spatial.current
            .query(x1, y1, x2, y2)
            .map((id) => current[id])
            .filter(
              (n) =>
                n &&
                n.x < x2 &&
                n.x + nodeMeta[n.type].width > x1 &&
                n.y < y2 &&
                n.y + nodeHeight(n) > y1,
            )
            .map((n) => n.id);
          setSelection(ids);
        }
        setSelectionBox(null);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      return;
    }
    if (document.body.classList.contains("space-pan") || e.button === 1) {
      const x = e.clientX,
        y = e.clientY,
        start = { ...viewport };
      const move = (ev: PointerEvent) =>
        setViewport({
          ...start,
          x: start.x + (ev.clientX - x) / start.zoom,
          y: start.y + (ev.clientY - y) / start.zoom,
        });
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      return;
    }
    setSelection([]);
    setSelectedEdge(null);
  };
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const r = root.current!.getBoundingClientRect(),
      mx = e.clientX - r.left,
      my = e.clientY - r.top,
      old = viewport.zoom,
      next = Math.min(2, Math.max(0.1, old * Math.exp(-e.deltaY * 0.001)));
    const wx = mx / old - viewport.x,
      wy = my / old - viewport.y;
    setViewport({ x: mx / next - wx, y: my / next - wy, zoom: next });
  };
  const addAt = (type: NodeKind, x?: number, y?: number) => {
    addNode(
      type,
      x ?? -viewport.x + size.width / (2 * viewport.zoom),
      y ?? -viewport.y + size.height / (2 * viewport.zoom),
    );
  };
  const menuAt = (e: React.MouseEvent) => {
    e.preventDefault();
    const w = world(e.clientX, e.clientY),
      r = root.current!.getBoundingClientRect();
    setContext({
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      worldX: w.x,
      worldY: w.y,
    });
  };
  const fit = () => {
    const ns = Object.values(nodes);
    if (!ns.length) return;
    const x1 = Math.min(...ns.map((n) => n.x)),
      y1 = Math.min(...ns.map((n) => n.y)),
      x2 = Math.max(...ns.map((n) => n.x + nodeMeta[n.type].width)),
      y2 = Math.max(...ns.map((n) => n.y + nodeHeight(n)));
    const z = Math.min(
      1.6,
      Math.max(
        0.1,
        Math.min(
          (size.width - 100) / (x2 - x1 + 100),
          (size.height - 100) / (y2 - y1 + 100),
        ),
      ),
    );
    setViewport({
      zoom: z,
      x: size.width / (2 * z) - (x1 + x2) / 2,
      y: size.height / (2 * z) - (y1 + y2) / 2,
    });
  };
  return (
    <div
      ref={root}
      className={`canvas-stage ${grid ? "grid-on" : "grid-off"} ${sidebarOpen ? "" : "sidebar-collapsed"}`}
      onPointerDown={pointerDown}
      onWheel={onWheel}
      onContextMenu={menuAt}
      onDoubleClick={(e) => {
        if (
          (e.target as HTMLElement).closest(
            ".node-card,.canvas-control,.minimap",
          )
        )
          return;
        const w = world(e.clientX, e.clientY);
        addNode("number", w.x, w.y);
      }}
    >
      <div
        className="grid-plane"
        style={{
          backgroundPosition: `${viewport.x * viewport.zoom}px ${viewport.y * viewport.zoom}px`,
          backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px`,
        }}
      />
      <EdgeLayer
        nodes={nodes}
        edges={edges}
        viewport={viewport}
        size={size}
        selectedEdge={selectedEdge}
        activeNodeId={activeNodeId}
        connecting={connecting}
        onEdgeClick={(id, alt) => {
          if (alt) deleteEdge(id);
          else setSelectedEdge(id);
        }}
      />
      <div
        className="nodes-layer"
        style={{
          transform: `translate(${viewport.x * viewport.zoom}px, ${viewport.y * viewport.zoom}px) scale(${viewport.zoom})`,
        }}
      >
        {visible.map((n) => (
          <NodeCard
            key={n.id}
            node={n}
            selected={selected.includes(n.id)}
            active={activeNodeId === n.id}
            scale={viewport.zoom}
            onMoveStart={startNode}
            onPortDown={startPort}
            onPortUp={finishPort}
          />
        ))}
      </div>
      {selectionBox && (
        <div
          className="selection-box"
          style={{
            left: (selectionBox.x + viewport.x) * viewport.zoom,
            top: (selectionBox.y + viewport.y) * viewport.zoom,
            width: selectionBox.w * viewport.zoom,
            height: selectionBox.h * viewport.zoom,
          }}
        />
      )}
      {context && (
        <div
          className="context-menu"
          style={{ left: context.x, top: context.y }}
        >
          <strong>Add node</strong>
          {(
            [
              "number",
              "string",
              "comparator",
              "if",
              "print",
              "loop",
              "operator",
            ] as NodeKind[]
          ).map((t) => (
            <button
              key={t}
              onClick={() => {
                addAt(t, context.worldX, context.worldY);
                setContext(null);
              }}
            >
              <span
                className={`type-icon ${t === "number" || t === "string" ? "amber" : t}`}
              >
                {nodeMeta[t].icon}
              </span>
              {nodeMeta[t].title}
            </button>
          ))}
        </div>
      )}
      <div className="canvas-controls">
        <button
          title="Zoom out"
          onClick={() =>
            setViewport({
              ...viewport,
              zoom: Math.max(0.1, viewport.zoom / 1.2),
            })
          }
        >
          <Minus size={14} />
        </button>
        <span>{Math.round(viewport.zoom * 100)}%</span>
        <button
          title="Zoom in"
          onClick={() =>
            setViewport({ ...viewport, zoom: Math.min(2, viewport.zoom * 1.2) })
          }
        >
          <Plus size={14} />
        </button>
        <i />
        <button title="Fit graph" onClick={fit}>
          <LocateFixed size={15} />
        </button>
        <button
          title="Toggle snap to grid"
          className={snap ? "control-active" : ""}
          onClick={toggleSnap}
        >
          <MousePointer2 size={14} />
        </button>
      </div>
      <Minimap
        nodes={nodes}
        viewport={viewport}
        size={size}
        onJump={setViewport}
      />
      <div className="canvas-hint">
        Space + drag to pan <span>·</span> Shift + drag to select
      </div>
    </div>
  );
}
