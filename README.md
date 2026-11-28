# Nodeflow Visual Editor

A dark, keyboard-friendly visual workflow editor built with React, TypeScript, Vite, Tailwind CSS, Zustand, and Canvas-rendered connections.

## Run locally

```bash
npm install
npm run dev
```

For a production build, run `npm run build`; `npm run preview` serves the generated build.

## Included

- Pan/zoom canvas with cursor-centered wheel zoom, grid toggle, optional snap, fit-to-graph, and minimap
- Searchable node hierarchy and seven editable node types
- Canvas-rendered, type-checked Exec/Data connections; drag ports to connect and Alt-click a wire to remove it
- Selection, multi-selection, drag-selection, move, collapse, duplicate, copy/paste, delete, and undo/redo
- Example graph on first load, automatic local persistence, JSON import/export, and save action
- Graph execution with conditional branches, a For Each Loop, output console, active-node and wire highlighting
- Viewport culling, a spatial grid index, memoized node cards, and normalized Zustand graph state

## Shortcuts

- `Space` + drag or middle mouse + drag: pan
- `Shift` + click / drag: multi-select / marquee select
- `Ctrl/⌘ + D`, `Ctrl/⌘ + C`, `Ctrl/⌘ + V`: duplicate, copy, paste
- `Ctrl/⌘ + Z`, `Ctrl/⌘ + Y`: undo, redo
- `Delete` / `Backspace`: delete selection
- `Alt` + click a wire: remove connection
- `?` or `F1`: shortcuts
