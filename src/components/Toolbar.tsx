import { useRef, useState } from "react";
import {
  Menu,
  Plus,
  FolderOpen,
  Save,
  Undo2,
  Redo2,
  Grid3X3,
  Play,
  Star,
  Settings,
  CircleHelp,
  Download,
  Upload,
} from "lucide-react";
import { NodeKind, nodeMeta } from "../nodes/nodeTypes";
import { useGraphStore } from "../store/graphStore";
export default function Toolbar({
  onAdd,
  onRun,
  onHelp,
  onSettings,
  onSave,
  onToggleSidebar,
  fps,
}: {
  onAdd: (t: NodeKind) => void;
  onRun: () => void;
  onHelp: () => void;
  onSettings: () => void;
  onSave: () => void;
  onToggleSidebar: () => void;
  fps: number;
}) {
  const [menu, setMenu] = useState(false),
    [fileMenu, setFileMenu] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const undo = useGraphStore((s) => s.undo),
    redo = useGraphStore((s) => s.redo),
    toggleGrid = useGraphStore((s) => s.toggleGrid),
    grid = useGraphStore((s) => s.grid),
    nodes = useGraphStore((s) => s.nodes),
    edges = useGraphStore((s) => s.edges),
    loadGraph = useGraphStore((s) => s.loadGraph),
    log = useGraphStore((s) => s.log);
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ nodes, edges }, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "nodeflow-graph.json";
    a.click();
    URL.revokeObjectURL(a.href);
    setFileMenu(false);
  };
  const importFile = (f?: File) => {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(String(reader.result));
        if (!d.nodes || !d.edges) throw new Error("Invalid graph format");
        loadGraph(d);
        log("Graph imported successfully.");
      } catch (e) {
        log(
          e instanceof Error ? e.message : "Could not import graph.",
          "error",
        );
      }
    };
    reader.readAsText(f);
    setFileMenu(false);
  };
  return (
    <header className="toolbar">
      <div className="toolbar-left">
        <button
          className="round-button menu-button"
          title="Toggle sidebar"
          onClick={onToggleSidebar}
        >
          <Menu size={18} />
        </button>
        <span className="toolbar-divider" />
        <div className="tool-pop">
          <button
            className="tool-button"
            title="Add node"
            onClick={() => setMenu(!menu)}
          >
            <Plus size={17} />
          </button>
          {menu && (
            <div className="popover add-popover">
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
                    onAdd(t);
                    setMenu(false);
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
        </div>
        <div className="tool-pop">
          <button
            className="tool-button"
            title="Open or export graph"
            onClick={() => setFileMenu(!fileMenu)}
          >
            <FolderOpen size={16} />
          </button>
          {fileMenu && (
            <div className="popover file-popover">
              <button
                onClick={() => {
                  file.current?.click();
                }}
              >
                <Upload size={14} />
                Import JSON
              </button>
              <button onClick={exportJson}>
                <Download size={14} />
                Export JSON
              </button>
            </div>
          )}
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => importFile(e.target.files?.[0])}
          />
        </div>
        <button className="tool-button" title="Save graph" onClick={onSave}>
          <Save size={16} />
        </button>
        <button className="tool-button" title="Undo (Ctrl+Z)" onClick={undo}>
          <Undo2 size={16} />
        </button>
        <button className="tool-button" title="Redo (Ctrl+Y)" onClick={redo}>
          <Redo2 size={16} />
        </button>
        <button
          className={`tool-button ${grid ? "pressed" : ""}`}
          title="Toggle grid"
          onClick={toggleGrid}
        >
          <Grid3X3 size={16} />
        </button>
        <button className="execute-button" onClick={onRun}>
          <Play size={13} fill="currentColor" /> <span>Execute Graph</span>
        </button>
        <div className="graph-stats">
          <span>{Object.keys(nodes).length.toLocaleString()} nodes</span>
          <i /> <span>{fps} FPS</span>
        </div>
      </div>
      <div className="toolbar-right">
        <button
          className="tool-button favorite"
          title="Favorite"
          onClick={() => {}}
        >
          <Star size={16} />
        </button>
        <button className="tool-button" title="Settings" onClick={onSettings}>
          <Settings size={16} />
        </button>
        <button
          className="tool-button"
          title="Keyboard shortcuts"
          onClick={onHelp}
        >
          <CircleHelp size={17} />
        </button>
      </div>
    </header>
  );
}
