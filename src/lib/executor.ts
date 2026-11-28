import { GraphEdge, GraphNode } from "../nodes/nodeTypes";
export interface RunResult {
  outputs: string[];
  visited: string[];
  errors: string[];
}
export function executeGraph(
  nodes: Record<string, GraphNode>,
  edges: Record<string, GraphEdge>,
): RunResult {
  const outputs: string[] = [],
    visited: string[] = [],
    errors: string[] = [],
    memo = new Map<string, unknown>(),
    edgeList = Object.values(edges),
    loopItems = new Map<string, unknown>();
  const input = (id: string, port: string): unknown => {
    const e = edgeList.find(
      (x) => x.toNode === id && x.toPort === port && x.kind === "data",
    );
    return e ? value(e.fromNode, e.fromPort) : undefined;
  };
  const value = (id: string, port: string): unknown => {
    const n = nodes[id];
    if (!n) return undefined;
    if (n.type === "loop" && port === "item") return loopItems.get(id);
    const key = id + ":" + port;
    if (memo.has(key)) return memo.get(key);
    let result: unknown;
    if (n.type === "number" || n.type === "string") result = n.value;
    else if (n.type === "comparator") {
      const a = input(id, "a"),
        b = input(id, "b");
      switch (n.operator) {
        case "not equal":
          result = a !== b;
          break;
        case ">":
          result = Number(a) > Number(b);
          break;
        case "<":
          result = Number(a) < Number(b);
          break;
        default:
          result = a === b || String(a) === String(b);
      }
    } else if (n.type === "operator") {
      const a = Number(input(id, "a")),
        b = Number(input(id, "b"));
      switch (n.operator) {
        case "subtract":
          result = a - b;
          break;
        case "multiply":
          result = a * b;
          break;
        case "divide":
          result = b === 0 ? NaN : a / b;
          break;
        default:
          result = a + b;
      }
    } else if (n.type === "loop") {
      const source = input(id, "items") ?? n.value;
      try {
        result = Array.isArray(source)
          ? source
          : JSON.parse(String(source ?? "[]"));
        if (!Array.isArray(result)) result = [];
      } catch {
        result = [];
      }
    }
    memo.set(key, result);
    return result;
  };
  const outgoing = (id: string, port: string) =>
    edgeList
      .filter(
        (e) => e.fromNode === id && e.fromPort === port && e.kind === "exec",
      )
      .map((e) => e.toNode);
  const traversed = new Set<string>();
  let steps = 0;
  const walk = (id: string, iteration = "") => {
    if (++steps > 10000) {
      errors.push(
        "Execution stopped: maximum step count reached (possible loop).",
      );
      return;
    }
    const visitKey = `${id}:${iteration}`;
    if (traversed.has(visitKey)) return;
    traversed.add(visitKey);
    const n = nodes[id];
    if (!n) return;
    visited.push(id);
    if (n.type === "print") {
      const v = input(id, "value");
      outputs.push(v === undefined ? "(no value)" : String(v));
      outgoing(id, "completed").forEach((w) => walk(w, iteration));
      return;
    }
    if (n.type === "if") {
      const c = Boolean(input(id, "condition"));
      outgoing(id, c ? "true" : "false").forEach((w) => walk(w, iteration));
      return;
    }
    if (n.type === "loop") {
      const items = value(id, "items");
      if (!Array.isArray(items)) {
        errors.push(
          `For Each Loop “${n.id.slice(0, 6)}” expects a JSON array.`,
        );
        return;
      }
      const limited = items.slice(0, 1000);
      if (items.length > 1000) errors.push("Loop capped at 1,000 iterations.");
      limited.forEach((item, index) => {
        loopItems.set(id, item);
        outgoing(id, "body").forEach((w) =>
          walk(w, `${iteration}/${id}[${index}]`),
        );
      });
      loopItems.delete(id);
      outgoing(id, "completed").forEach((w) => walk(w, iteration));
      return;
    }
    const next = edgeList
      .filter((e) => e.fromNode === id && e.kind === "exec")
      .map((e) => e.toNode);
    next.forEach((w) => walk(w, iteration));
  };
  const starters = Object.values(nodes)
    .filter(
      (n) => !edgeList.some((e) => e.toNode === n.id && e.kind === "exec"),
    )
    .sort((a, b) => a.y - b.y || a.x - b.x);
  starters.forEach((n) => walk(n.id));
  return { outputs, visited, errors };
}
