# NODEWORKS — Graph Engine

## Purpose
The graph engine owns factory topology independently of React rendering and independently of production simulation. Factory Workspace, Power House and Factory Management read one shared graph store.

## Data model
- A node has a stable graph ID, machine definition ID, workspace coordinates and enabled/paused state.
- An edge has stable endpoint references, output/input port IDs, one selected resource ID and a maximum transfer rate.
- Machine definitions remain in the content catalogue. Graph nodes reference definitions rather than copying mutable catalogue data.
- Graph IDs are generated monotonically within the current in-memory graph. Durable save identity and migration arrive with the save-system phase.

## Connection invariants
1. Both endpoint nodes and ports must exist.
2. Edges must run from output to input.
3. Source and target ports must share the selected resource.
4. Self-connections and duplicate endpoint/resource edges are rejected.
5. A port's total allocated edge rate cannot exceed its declared rate.
6. When ports share multiple resources, the user must choose the resource explicitly.
7. Removing a node removes every edge that references it.

## Graph operations
Pure operations create an empty graph, place a machine, connect ports, move a node, pause/resume a node and remove a node. Each operation returns a typed success/error result and never mutates the previous graph value.

## Current interface
- The Factory machine library places nodes on the canvas.
- Output ports are selected first; a compatible input port completes a connection.
- Multi-resource port pairs show a resource picker.
- Node headers support pointer/touch dragging.
- Node cards expose pause/resume and delete actions.
- Power House filters the shared graph for power-sector nodes; Factory Management reads shared node and edge totals.

## Deliberate boundaries
The graph engine does not yet move inventory, execute recipes, consume electricity, simulate machine status, or persist saves. Those belong to production, power and save milestones. Pan/zoom, edge rerouting and richer port-level inspector controls remain workspace UX work.
