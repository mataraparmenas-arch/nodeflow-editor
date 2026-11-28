import React, { memo } from "react";
import { ChevronDown, ChevronRight, GripVertical } from "lucide-react";
import { GraphNode, portsFor, nodeMeta } from "../nodes/nodeTypes";
import { useGraphStore } from "../store/graphStore";
export const nodeHeight = (n: GraphNode) => {
  if (n.collapsed) return 43;
  const ps = portsFor(n),
    count = Math.max(
      ps.filter((p) => p.direction === "input").length,
      ps.filter((p) => p.direction === "output").length,
    );
  return ["number", "string", "comparator", "operator", "loop"].includes(n.type)
    ? 151 + count * 27
    : Math.max(145, 61 + count * 27);
};
export const portY = (n: GraphNode, portId: string) => {
  const p = portsFor(n).find((x) => x.id === portId);
  if (!p) return 78;
  const group = portsFor(n).filter((x) => x.direction === p.direction);
  return 78 + group.findIndex((x) => x.id === portId) * 27;
};
interface Props {
  node: GraphNode;
  selected: boolean;
  active: boolean;
  scale: number;
  onMoveStart: (e: React.PointerEvent, node: GraphNode) => void;
  onPortDown: (e: React.PointerEvent, node: GraphNode, portId: string) => void;
  onPortUp: (e: React.PointerEvent, node: GraphNode, portId: string) => void;
}
function NodeCardView({
  node,
  selected,
  active,
  scale,
  onMoveStart,
  onPortDown,
  onPortUp,
}: Props) {
  const update = useGraphStore((s) => s.updateNode);
  const meta = nodeMeta[node.type];
  const ports = portsFor(node);
  const ins = ports.filter((p) => p.direction === "input"),
    outs = ports.filter((p) => p.direction === "output");
  return (
    <div
      className={`node-card type-${meta.color} ${selected ? "selected" : ""} ${active ? "running" : ""}`}
      style={{
        left: node.x,
        top: node.y,
        width: meta.width,
        minHeight: nodeHeight(node),
        transform: `scale(1)`,
        zIndex: selected ? 4 : 2,
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onMoveStart(e, node);
      }}
    >
      <div className="node-head">
        <button
          className="collapse-btn"
          aria-label="Collapse node"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => update(node.id, { collapsed: !node.collapsed })}
        >
          {node.collapsed ? (
            <ChevronRight size={16} />
          ) : (
            <ChevronDown size={16} />
          )}
        </button>
        <span>{meta.title}</span>
        <GripVertical className="node-grip" size={15} />
      </div>
      {!node.collapsed && (
        <>
          <div className="port-area">
            <div className="port-column input-column">
              {ins.map((p) => (
                <div
                  className="port-row"
                  key={p.id}
                  style={{ top: portY(node, p.id) }}
                >
                  <button
                    title={`${p.label} (${p.kind})`}
                    className={`port ${p.kind}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onPortDown(e, node, p.id);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      onPortUp(e, node, p.id);
                    }}
                  />
                  <span>{p.label}</span>
                </div>
              ))}
            </div>
            <div className="port-column output-column">
              {outs.map((p) => (
                <div
                  className="port-row"
                  key={p.id}
                  style={{ top: portY(node, p.id) }}
                >
                  <span>{p.label}</span>
                  <button
                    title={`${p.label} (${p.kind})`}
                    className={`port ${p.kind}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onPortDown(e, node, p.id);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      onPortUp(e, node, p.id);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
          {["number", "string"].includes(node.type) && (
            <div
              className="node-field"
              style={{ marginTop: 44 + Math.max(ins.length, outs.length) * 27 }}
            >
              <label>Value</label>
              {node.type === "number" ? (
                <input
                  aria-label="Value"
                  type="number"
                  step="any"
                  value={Number(node.value ?? 0)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    update(node.id, {
                      value:
                        e.target.value === "" ? "" : Number(e.target.value),
                    })
                  }
                />
              ) : (
                <input
                  aria-label="Value"
                  value={String(node.value ?? "")}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => update(node.id, { value: e.target.value })}
                />
              )}
            </div>
          )}
          {node.type === "loop" && (
            <div
              className="node-field"
              style={{ marginTop: 44 + Math.max(ins.length, outs.length) * 27 }}
            >
              <label>Items</label>
              <input
                aria-label="Loop items as JSON"
                value={String(node.value ?? "[1, 2, 3]")}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => update(node.id, { value: e.target.value })}
              />
            </div>
          )}
          {node.type === "comparator" && (
            <div
              className="node-field"
              style={{ marginTop: 44 + Math.max(ins.length, outs.length) * 27 }}
            >
              <label>Comparator</label>
              <select
                aria-label="Comparator"
                value={node.operator ?? "equal"}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => update(node.id, { operator: e.target.value })}
              >
                <option>equal</option>
                <option>not equal</option>
                <option>&gt;</option>
                <option>&lt;</option>
              </select>
            </div>
          )}
          {node.type === "operator" && (
            <div className="node-field">
              <label>Operator</label>
              <select
                onPointerDown={(e) => e.stopPropagation()}
                value={node.operator ?? "add"}
                onChange={(e) => update(node.id, { operator: e.target.value })}
              >
                <option value="add">add</option>
                <option value="subtract">subtract</option>
                <option value="multiply">multiply</option>
                <option value="divide">divide</option>
              </select>
            </div>
          )}
        </>
      )}
    </div>
  );
}
export default memo(
  NodeCardView,
  (a, b) =>
    a.node === b.node &&
    a.selected === b.selected &&
    a.active === b.active &&
    a.scale === b.scale,
);
