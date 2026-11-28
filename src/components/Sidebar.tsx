import { memo, useMemo, useState } from "react";
import { Search, SlidersHorizontal, MapPin, Layers, Plus } from "lucide-react";
import { NodeKind, nodeMeta } from "../nodes/nodeTypes";
import { useGraphStore } from "../store/graphStore";

const colors: Record<NodeKind, string> = {
  number: "amber",
  string: "amber",
  comparator: "red",
  if: "green",
  print: "purple",
  loop: "green",
  operator: "teal",
};

const HierarchyRow = memo(function HierarchyRow({
  id,
  selected,
  onFocus,
}: {
  id: string;
  selected: boolean;
  onFocus: (id: string) => void;
}) {
  const node = useGraphStore((s) => s.nodes[id]);
  if (!node) return null;
  return (
    <button
      className={`hierarchy-item ${selected ? "active" : ""}`}
      onClick={() => onFocus(node.id)}
    >
      <span className={`type-icon ${colors[node.type]}`}>
        {nodeMeta[node.type].icon}
      </span>
      <span className="hierarchy-text">
        <strong>{nodeMeta[node.type].title}</strong>
        <small>
          <MapPin size={10} /> x: {Math.round(node.x)}, y: {Math.round(node.y)}
        </small>
      </span>
    </button>
  );
});

export default function Sidebar({
  onFocus,
  onAdd,
}: {
  onFocus: (id: string) => void;
  onAdd: (type: NodeKind) => void;
}) {
  const nodeIds = useGraphStore((s) => s.nodeIds);
  const selected = useGraphStore((s) => s.selected);
  const setSelection = useGraphStore((s) => s.setSelection);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Name");
  const [filter, setFilter] = useState(false);
  const rows = useMemo(() => {
    const needle = query.toLowerCase();
    return nodeIds
      .filter((id) => {
        const n = useGraphStore.getState().nodes[id];
        return n && nodeMeta[n.type].title.toLowerCase().includes(needle);
      })
      .sort((a, b) => {
        const na = useGraphStore.getState().nodes[a];
        const nb = useGraphStore.getState().nodes[b];
        return sort === "Type"
          ? na.type.localeCompare(nb.type) ||
              nodeMeta[na.type].title.localeCompare(nodeMeta[nb.type].title)
          : nodeMeta[na.type].title.localeCompare(nodeMeta[nb.type].title);
      });
  }, [nodeIds, query, sort]);
  const focus = (id: string) => {
    setSelection([id]);
    onFocus(id);
  };

  return (
    <aside className="sidebar">
      <div className="side-title">
        <Layers size={16} />
        <span>Node Hierarchy</span>
        <button title="Add node" onClick={() => onAdd("number")}>
          <Plus size={16} />
        </button>
      </div>
      <div className="search-wrap">
        <Search size={15} />
        <input
          placeholder="Search nodes..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="sort-row">
        <label>Sort by</label>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option>Name</option>
          <option>Type</option>
        </select>
        <button
          title="Filter node types"
          className={filter ? "active" : ""}
          onClick={() => setFilter(!filter)}
        >
          <SlidersHorizontal size={15} />
        </button>
      </div>
      {filter && (
        <div className="quick-types">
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
                setQuery(nodeMeta[t].title);
                setFilter(false);
              }}
            >
              {nodeMeta[t].title}
            </button>
          ))}
        </div>
      )}
      <div className="node-count">
        Showing {rows.length} of {nodeIds.length}
      </div>
      <div className="hierarchy-list">
        {rows.map((id) => (
          <HierarchyRow
            key={id}
            id={id}
            selected={selected.includes(id)}
            onFocus={focus}
          />
        ))}
        {rows.length === 0 && (
          <div className="empty-results">No nodes match your search.</div>
        )}
      </div>
    </aside>
  );
}
