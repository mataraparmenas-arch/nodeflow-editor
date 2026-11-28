import { GraphNode, nodeMeta, portsFor } from "../nodes/nodeTypes";
const CELL = 512;
function bounds(n: GraphNode) {
  const count = Math.max(
    portsFor(n).filter((p) => p.direction === "input").length,
    portsFor(n).filter((p) => p.direction === "output").length,
  );
  const hasField = [
    "number",
    "string",
    "comparator",
    "operator",
    "loop",
  ].includes(n.type);
  return {
    x: n.x,
    y: n.y,
    w: nodeMeta[n.type].width,
    h: n.collapsed
      ? 43
      : hasField
        ? 151 + count * 27
        : Math.max(145, 61 + count * 27),
  };
}
export class SpatialIndex {
  private cells = new Map<string, Set<string>>();
  private membership = new Map<string, string[]>();
  private previous: Record<string, GraphNode> = {};
  private key(x: number, y: number) {
    return `${x},${y}`;
  }
  private occupy(id: string, n: GraphNode, remove = false) {
    const b = bounds(n),
      x1 = Math.floor(b.x / CELL),
      x2 = Math.floor((b.x + b.w) / CELL),
      y1 = Math.floor(b.y / CELL),
      y2 = Math.floor((b.y + b.h) / CELL);
    const keys: string[] = [];
    for (let x = x1; x <= x2; x++)
      for (let y = y1; y <= y2; y++) {
        const k = this.key(x, y);
        keys.push(k);
        if (remove) {
          const set = this.cells.get(k);
          set?.delete(id);
          if (set?.size === 0) this.cells.delete(k);
        } else {
          let set = this.cells.get(k);
          if (!set) this.cells.set(k, (set = new Set()));
          set.add(id);
        }
      }
    if (remove) this.membership.delete(id);
    else this.membership.set(id, keys);
  }
  sync(nodes: Record<string, GraphNode>) {
    if (this.previous === nodes) return;
    for (const [id, n] of Object.entries(this.previous)) {
      if (!nodes[id] || nodes[id] !== n) this.occupy(id, n, true);
    }
    for (const [id, n] of Object.entries(nodes)) {
      if (!this.previous[id] || this.previous[id] !== n) this.occupy(id, n);
    }
    this.previous = nodes;
  }
  query(x1: number, y1: number, x2: number, y2: number) {
    const found = new Set<string>();
    for (let x = Math.floor(x1 / CELL); x <= Math.floor(x2 / CELL); x++)
      for (let y = Math.floor(y1 / CELL); y <= Math.floor(y2 / CELL); y++)
        this.cells.get(this.key(x, y))?.forEach((id) => found.add(id));
    return [...found];
  }
}
