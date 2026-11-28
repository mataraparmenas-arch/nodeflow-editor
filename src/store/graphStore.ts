import { create } from "zustand";
import { GraphNode, GraphEdge, NodeKind, makeNode } from "../nodes/nodeTypes";
export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}
interface Snapshot {
  nodes: Record<string, GraphNode>;
  edges: Record<string, GraphEdge>;
}
interface GraphState extends Snapshot {
  nodeIds: string[];
  viewport: Viewport;
  selected: string[];
  selectedEdge: string | null;
  connecting: {
    nodeId: string;
    portId: string;
    kind: "exec" | "data";
    direction: "input" | "output";
    x: number;
    y: number;
  } | null;
  running: boolean;
  activeNodeId: string | null;
  logs: { text: string; kind: "info" | "error"; time: string }[];
  grid: boolean;
  snap: boolean;
  undoStack: Snapshot[];
  redoStack: Snapshot[];
  addNode: (type: NodeKind, x: number, y: number) => string;
  deleteSelection: () => void;
  setSelection: (ids: string[]) => void;
  setSelectedEdge: (id: string | null) => void;
  moveNodes: (
    moves: Record<string, { x: number; y: number }>,
    record?: boolean,
  ) => void;
  updateNode: (id: string, patch: Partial<GraphNode>) => void;
  connect: (edge: GraphEdge) => void;
  deleteEdge: (id: string) => void;
  setViewport: (v: Viewport) => void;
  setConnecting: (v: GraphState["connecting"]) => void;
  setRunning: (v: boolean) => void;
  setActiveNode: (id: string | null) => void;
  log: (text: string, kind?: "info" | "error") => void;
  clearLogs: () => void;
  undo: () => void;
  redo: () => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  loadGraph: (s: Snapshot) => void;
  exportGraph: () => Snapshot;
  recordSnapshot: (s: Snapshot) => void;
}
const key = "nodeflow-graph-v1";
function example(): Snapshot {
  const list: GraphNode[] = [
    { id: "num10", type: "number", x: 46, y: 131, value: 10 },
    { id: "num15", type: "number", x: 46, y: 471, value: 15 },
    { id: "compare", type: "comparator", x: 390, y: 301, operator: "equal" },
    { id: "if", type: "if", x: 734, y: 301 },
    { id: "strFalse", type: "string", x: 734, y: 45, value: "False branch" },
    { id: "strTrue", type: "string", x: 734, y: 471, value: "True branch" },
    { id: "printT", type: "print", x: 1078, y: 216 },
    { id: "printF", type: "print", x: 1078, y: 386 },
  ];
  const edges: GraphEdge[] = [
    {
      id: "e1",
      fromNode: "num10",
      fromPort: "completed",
      toNode: "compare",
      toPort: "exec",
      kind: "exec",
    },
    {
      id: "e2",
      fromNode: "num10",
      fromPort: "value",
      toNode: "compare",
      toPort: "a",
      kind: "data",
    },
    {
      id: "e3",
      fromNode: "num15",
      fromPort: "value",
      toNode: "compare",
      toPort: "b",
      kind: "data",
    },
    {
      id: "e4",
      fromNode: "compare",
      fromPort: "completed",
      toNode: "if",
      toPort: "exec",
      kind: "exec",
    },
    {
      id: "e5",
      fromNode: "compare",
      fromPort: "result",
      toNode: "if",
      toPort: "condition",
      kind: "data",
    },
    {
      id: "e6",
      fromNode: "if",
      fromPort: "true",
      toNode: "printT",
      toPort: "exec",
      kind: "exec",
    },
    {
      id: "e7",
      fromNode: "if",
      fromPort: "false",
      toNode: "printF",
      toPort: "exec",
      kind: "exec",
    },
    {
      id: "e8",
      fromNode: "strFalse",
      fromPort: "value",
      toNode: "printF",
      toPort: "value",
      kind: "data",
    },
    {
      id: "e9",
      fromNode: "strTrue",
      fromPort: "value",
      toNode: "printT",
      toPort: "value",
      kind: "data",
    },
  ];
  return {
    nodes: Object.fromEntries(list.map((n) => [n.id, n])),
    edges: Object.fromEntries(edges.map((e) => [e.id, e])),
  };
}
function readInitial(): Snapshot {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.nodes && parsed?.edges) return parsed;
    }
  } catch {}
  return example();
}
const initial = readInitial();
const snap = (s: GraphState): Snapshot => ({ nodes: s.nodes, edges: s.edges });
const history = (s: GraphState) => ({
  undoStack: [...s.undoStack, snap(s)].slice(-80),
  redoStack: [],
});
export const useGraphStore = create<GraphState>((set, get) => ({
  ...initial,
  nodeIds: Object.keys(initial.nodes),
  viewport: { x: 0, y: 0, zoom: 1 },
  selected: [],
  selectedEdge: null,
  connecting: null,
  running: false,
  activeNodeId: null,
  logs: [],
  grid: true,
  snap: false,
  undoStack: [],
  redoStack: [],
  addNode: (type, x, y) => {
    const n = makeNode(type, x, y);
    set((s) => ({
      ...history(s),
      nodes: { ...s.nodes, [n.id]: n },
      nodeIds: [...s.nodeIds, n.id],
      selected: [n.id],
      selectedEdge: null,
    }));
    return n.id;
  },
  deleteSelection: () =>
    set((s) => {
      if (!s.selected.length && !s.selectedEdge) return s;
      const h = history(s),
        nodes = { ...s.nodes },
        edges = { ...s.edges };
      s.selected.forEach((id) => delete nodes[id]);
      Object.values(edges).forEach((e) => {
        if (
          s.selected.includes(e.fromNode) ||
          s.selected.includes(e.toNode) ||
          e.id === s.selectedEdge
        )
          delete edges[e.id];
      });
      return {
        ...h,
        nodes,
        edges,
        nodeIds: s.nodeIds.filter((id) => !s.selected.includes(id)),
        selected: [],
        selectedEdge: null,
      };
    }),
  setSelection: (selected) => set({ selected, selectedEdge: null }),
  setSelectedEdge: (selectedEdge) => set({ selectedEdge, selected: [] }),
  moveNodes: (moves, record = false) =>
    set((s) => {
      const nodes = { ...s.nodes };
      for (const [id, pos] of Object.entries(moves)) {
        const n = nodes[id];
        if (n && (n.x !== pos.x || n.y !== pos.y)) nodes[id] = { ...n, ...pos };
      }
      return { ...(record ? history(s) : {}), nodes };
    }),
  updateNode: (id, patch) =>
    set((s) => {
      const n = s.nodes[id];
      if (!n) return s;
      return { ...history(s), nodes: { ...s.nodes, [id]: { ...n, ...patch } } };
    }),
  connect: (edge) =>
    set((s) => ({ ...history(s), edges: { ...s.edges, [edge.id]: edge } })),
  deleteEdge: (id) =>
    set((s) => {
      if (!s.edges[id]) return s;
      const edges = { ...s.edges };
      delete edges[id];
      return { ...history(s), edges, selectedEdge: null };
    }),
  setViewport: (viewport) => set({ viewport }),
  setConnecting: (connecting) => set({ connecting }),
  setRunning: (running) => set({ running }),
  setActiveNode: (activeNodeId) => set({ activeNodeId }),
  log: (text, kind = "info") =>
    set((s) => ({
      logs: [
        ...s.logs,
        { text, kind, time: new Date().toLocaleTimeString() },
      ].slice(-150),
    })),
  clearLogs: () => set({ logs: [] }),
  undo: () =>
    set((s) => {
      if (!s.undoStack.length) return s;
      const previous = s.undoStack.at(-1)!;
      return {
        ...previous,
        nodeIds: Object.keys(previous.nodes),
        undoStack: s.undoStack.slice(0, -1),
        redoStack: [...s.redoStack, snap(s)],
        selected: [],
        selectedEdge: null,
      };
    }),
  redo: () =>
    set((s) => {
      if (!s.redoStack.length) return s;
      const next = s.redoStack.at(-1)!;
      return {
        ...next,
        nodeIds: Object.keys(next.nodes),
        redoStack: s.redoStack.slice(0, -1),
        undoStack: [...s.undoStack, snap(s)],
      };
    }),
  toggleGrid: () => set((s) => ({ grid: !s.grid })),
  toggleSnap: () => set((s) => ({ snap: !s.snap })),
  loadGraph: (g) =>
    set((s) => ({
      ...history(s),
      nodes: g.nodes,
      edges: g.edges,
      nodeIds: Object.keys(g.nodes),
      selected: [],
    })),
  exportGraph: () => ({ nodes: get().nodes, edges: get().edges }),
  recordSnapshot: (before) =>
    set((s) => ({
      undoStack: [...s.undoStack, before].slice(-80),
      redoStack: [],
    })),
}));
if (typeof window !== "undefined") {
  let saveTimer: number | undefined;
  useGraphStore.subscribe((s, prev) => {
    if (s.nodes === prev.nodes && s.edges === prev.edges) return;
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const current = useGraphStore.getState();
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ nodes: current.nodes, edges: current.edges }),
        );
      } catch {}
    }, 250);
  });
}
