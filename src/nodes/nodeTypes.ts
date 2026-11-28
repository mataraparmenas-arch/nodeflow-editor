export type PortKind = "exec" | "data";
export type NodeKind =
  "number" | "string" | "comparator" | "if" | "print" | "loop" | "operator";
export interface Port {
  id: string;
  label: string;
  kind: PortKind;
  direction: "input" | "output";
  valueType?: string;
}
export interface GraphNode {
  id: string;
  type: NodeKind;
  x: number;
  y: number;
  value?: string | number;
  operator?: string;
  collapsed?: boolean;
  active?: boolean;
}
export interface GraphEdge {
  id: string;
  fromNode: string;
  fromPort: string;
  toNode: string;
  toPort: string;
  kind: PortKind;
}
export const nodeMeta: Record<
  NodeKind,
  { title: string; color: string; icon: string; width: number }
> = {
  number: { title: "Numeric Value", color: "amber", icon: "◉", width: 230 },
  string: { title: "String Value", color: "amber", icon: "T", width: 230 },
  comparator: { title: "Comparator", color: "red", icon: "≟", width: 250 },
  if: { title: "If", color: "green", icon: "◇", width: 210 },
  print: { title: "Print", color: "purple", icon: "▣", width: 230 },
  loop: { title: "For Each Loop", color: "green", icon: "↻", width: 230 },
  operator: { title: "Operator", color: "teal", icon: "ƒ", width: 230 },
};
export function portsFor(n: GraphNode): Port[] {
  const execIn: Port = {
      id: "exec",
      label: "Exec",
      kind: "exec",
      direction: "input",
    },
    complete: Port = {
      id: "completed",
      label: "Completed",
      kind: "exec",
      direction: "output",
    };
  switch (n.type) {
    case "number":
    case "string":
      return [
        { ...complete },
        {
          id: "value",
          label: "Value",
          kind: "data",
          direction: "output",
          valueType: n.type,
        },
      ];
    case "comparator":
      return [
        execIn,
        { id: "a", label: "A", kind: "data", direction: "input" },
        { id: "b", label: "B", kind: "data", direction: "input" },
        { ...complete },
        {
          id: "result",
          label: "Result",
          kind: "data",
          direction: "output",
          valueType: "boolean",
        },
      ];
    case "if":
      return [
        execIn,
        {
          id: "condition",
          label: "Condition",
          kind: "data",
          direction: "input",
        },
        { id: "true", label: "True", kind: "exec", direction: "output" },
        { id: "false", label: "False", kind: "exec", direction: "output" },
      ];
    case "print":
      return [
        execIn,
        { id: "value", label: "Value", kind: "data", direction: "input" },
        { ...complete },
      ];
    case "loop":
      return [
        execIn,
        { id: "items", label: "Items", kind: "data", direction: "input" },
        { id: "body", label: "Loop Body", kind: "exec", direction: "output" },
        { ...complete },
        { id: "item", label: "Item", kind: "data", direction: "output" },
      ];
    case "operator":
      return [
        execIn,
        { id: "a", label: "A", kind: "data", direction: "input" },
        { id: "b", label: "B", kind: "data", direction: "input" },
        { ...complete },
        { id: "result", label: "Result", kind: "data", direction: "output" },
      ];
  }
}
export function makeNode(type: NodeKind, x: number, y: number): GraphNode {
  const n: GraphNode = { id: crypto.randomUUID(), type, x, y };
  if (type === "number") n.value = 0;
  if (type === "string") n.value = "";
  if (type === "comparator") n.operator = "equal";
  if (type === "operator") n.operator = "add";
  if (type === "loop") n.value = "[1, 2, 3]";
  return n;
}
