import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Terminal,
  Trash2,
  PanelBottomClose,
  CheckCircle2,
  AlertCircle,
  Command,
} from "lucide-react";
import Toolbar from "./components/Toolbar";
import Sidebar from "./components/Sidebar";
import Canvas from "./components/Canvas";
import { useGraphStore } from "./store/graphStore";
import { NodeKind } from "./nodes/nodeTypes";
import { executeGraph } from "./lib/executor";
import "./styles.css";
export default function App() {
  const [sidebar, setSidebar] = useState(true),
    [fps, setFps] = useState(60),
    [modal, setModal] = useState<null | "help" | "settings">(null),
    [consoleOpen, setConsoleOpen] = useState(true);
  const timer = useRef<number[]>([]);
  const addNode = useGraphStore((s) => s.addNode),
    setViewport = useGraphStore((s) => s.setViewport),
    viewport = useGraphStore((s) => s.viewport),
    nodes = useGraphStore((s) => s.nodes),
    edges = useGraphStore((s) => s.edges),
    logs = useGraphStore((s) => s.logs),
    clearLogs = useGraphStore((s) => s.clearLogs),
    log = useGraphStore((s) => s.log),
    running = useGraphStore((s) => s.running),
    setRunning = useGraphStore((s) => s.setRunning),
    setActiveNode = useGraphStore((s) => s.setActiveNode),
    selected = useGraphStore((s) => s.selected),
    selectedEdge = useGraphStore((s) => s.selectedEdge),
    deleteSelection = useGraphStore((s) => s.deleteSelection);
  const reportFps = useCallback((v: number) => setFps(v), []);
  const run = () => {
    if (running) return;
    timer.current.forEach(clearTimeout);
    timer.current = [];
    clearLogs();
    setActiveNode(null);
    setRunning(true);
    log("▶  Executing workflow...");
    const result = executeGraph(nodes, edges);
    result.errors.forEach((e) => log(e, "error"));
    result.outputs.forEach((o, i) => log(`Output ${i + 1}: ${o}`));
    if (!result.outputs.length && !result.errors.length)
      log("Execution finished — no Print nodes were reached.");
    result.visited.forEach((id, i) =>
      timer.current.push(window.setTimeout(() => setActiveNode(id), i * 180)),
    );
    timer.current.push(
      window.setTimeout(
        () => {
          setActiveNode(null);
          setRunning(false);
          log(
            `✓  Finished in ${(result.visited.length * 0.18).toFixed(2)}s · ${result.visited.length} nodes executed.`,
          );
        },
        Math.max(500, result.visited.length * 180 + 100),
      ),
    );
  };
  const addAtCenter = (type: NodeKind) =>
    addNode(
      type,
      -viewport.x + 650 / viewport.zoom,
      -viewport.y + 260 / viewport.zoom,
    );
  const save = () => {
    try {
      localStorage.setItem(
        "nodeflow-graph-v1",
        JSON.stringify({ nodes, edges }),
      );
      log("Graph saved to this browser.");
    } catch {
      log("Save failed: browser storage is unavailable.", "error");
    }
  };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target?.matches("input,textarea,select,[contenteditable=true]")) {
        if (e.key === "Escape") target.blur();
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        useGraphStore.getState().undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        useGraphStore.getState().redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        const s = useGraphStore.getState();
        s.selected.forEach((id) => {
          const n = s.nodes[id];
          if (n) {
            const clone = {
              ...n,
              id: crypto.randomUUID(),
              x: n.x + 36,
              y: n.y + 36,
              active: false,
            };
            s.addNode(n.type, clone.x, clone.y);
            const newest = Object.values(useGraphStore.getState().nodes).at(-1);
            if (newest)
              useGraphStore.setState((st) => ({
                nodes: { ...st.nodes, [newest.id]: { ...newest, ...clone } },
              }));
          }
        });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
        const s = useGraphStore.getState();
        const data = Object.values(s.nodes).filter((n) =>
          s.selected.includes(n.id),
        );
        sessionStorage.setItem("nodeflow-clipboard", JSON.stringify(data));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        try {
          const data = JSON.parse(
            sessionStorage.getItem("nodeflow-clipboard") || "[]",
          );
          data.forEach((n: any) => {
            const id = useGraphStore
              .getState()
              .addNode(n.type, n.x + 30, n.y + 30);
            useGraphStore.setState((s) => ({
              nodes: {
                ...s.nodes,
                [id]: { ...n, id, x: n.x + 30, y: n.y + 30 },
              },
            }));
          });
        } catch {}
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selected.length || selectedEdge) {
          e.preventDefault();
          deleteSelection();
          if (selectedEdge) useGraphStore.getState().deleteEdge(selectedEdge);
        }
      } else if (e.key === "?" || e.key === "F1") {
        setModal("help");
      } else if (e.key === "Escape") {
        setModal(null);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") e.preventDefault();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [selected, selectedEdge, deleteSelection]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space") document.body.classList.add("space-pan");
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") document.body.classList.remove("space-pan");
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);
  return (
    <div className="app-shell">
      <div className="brandbar">
        <div className="brand-mark">n</div>
        <strong>nodeflow</strong>
        <span className="brand-slash">/</span>
        <span className="graph-name">example workflow</span>
        <span className="saved-indicator">
          <i /> All changes saved
        </span>
      </div>
      <Toolbar
        onAdd={addAtCenter}
        onRun={run}
        onHelp={() => setModal("help")}
        onSettings={() => setModal("settings")}
        onSave={save}
        onToggleSidebar={() => setSidebar(!sidebar)}
        fps={fps}
      />
      <div className="workspace">
        <div className={`sidebar-holder ${sidebar ? "" : "hidden"}`}>
          <Sidebar
            onFocus={(id) => {
              const n = nodes[id];
              if (n)
                setViewport({
                  ...viewport,
                  x: 320 - n.x - 100,
                  y: 220 - n.y,
                  zoom: Math.max(viewport.zoom, 0.65),
                });
            }}
            onAdd={addAtCenter}
          />
        </div>
        <main className="editor-column">
          <div className="canvas-holder">
            <Canvas onFps={reportFps} sidebarOpen={sidebar} />
          </div>
          <section className={`console-panel ${consoleOpen ? "" : "closed"}`}>
            <div className="console-header">
              <div className="console-title">
                <Terminal size={15} />
                <strong>Execution console</strong>
                <span className="log-badge">{logs.length}</span>
                {running && (
                  <span className="running-label">
                    <Activity size={13} /> Running
                  </span>
                )}
              </div>
              <div className="console-actions">
                <button title="Clear console" onClick={clearLogs}>
                  <Trash2 size={14} />
                </button>
                <button
                  title="Collapse console"
                  onClick={() => setConsoleOpen(!consoleOpen)}
                >
                  <PanelBottomClose size={15} />
                </button>
              </div>
            </div>
            {consoleOpen && (
              <div className="console-body">
                {logs.length === 0 ? (
                  <div className="console-empty">
                    Run your graph to see output and execution details here.
                  </div>
                ) : (
                  logs.map((l, i) => (
                    <div
                      className={`console-line ${l.kind}`}
                      key={`${i}-${l.text}`}
                    >
                      <time>{l.time}</time>
                      {l.kind === "error" ? (
                        <AlertCircle size={13} />
                      ) : (
                        <CheckCircle2 size={13} />
                      )}
                      <span>{l.text}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </main>
      </div>
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div className="modal">
            <div className="modal-head">
              <div>
                <Command size={17} />
                <strong>
                  {modal === "help" ? "Keyboard shortcuts" : "Editor settings"}
                </strong>
              </div>
              <button onClick={() => setModal(null)}>×</button>
            </div>
            {modal === "help" ? (
              <div className="shortcut-list">
                {[
                  ["Space + drag", "Pan the canvas"],
                  ["Middle mouse drag", "Pan the canvas"],
                  ["Scroll wheel", "Zoom toward cursor"],
                  ["Shift + click / drag", "Multi-select nodes"],
                  ["Ctrl / ⌘ + D", "Duplicate selected nodes"],
                  ["Ctrl / ⌘ + C / V", "Copy / paste nodes"],
                  ["Ctrl / ⌘ + Z", "Undo"],
                  ["Ctrl / ⌘ + Y", "Redo"],
                  ["Delete / Backspace", "Delete selection"],
                  ["Alt + click wire", "Delete a connection"],
                  ["Double-click canvas", "Add a node"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <kbd>{k}</kbd>
                    <span>{v}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="settings-body">
                <label>
                  <span>Snap to grid</span>
                  <button
                    className="settings-toggle"
                    onClick={() => useGraphStore.getState().toggleSnap()}
                  >
                    {useGraphStore((s) => s.snap) ? "On" : "Off"}
                  </button>
                </label>
                <label>
                  <span>Canvas grid</span>
                  <button
                    className="settings-toggle"
                    onClick={() => useGraphStore.getState().toggleGrid()}
                  >
                    {useGraphStore((s) => s.grid) ? "On" : "Off"}
                  </button>
                </label>
                <label>
                  <span>Zoom level</span>
                  <span>{Math.round(viewport.zoom * 100)}%</span>
                </label>
                <p>
                  Graph data is automatically saved locally in this browser.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
