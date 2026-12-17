import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, WheelEvent } from "react";
import { machines, recipes, resources } from "./content";
import type { MachineDefinition } from "./content/types";
import type { FactoryGraph, GraphEdge, GraphError, GraphNode, PortEndpoint } from "./graph/types";
import type { SimulationState } from "./simulation/types";

interface FactoryWorkspaceProps {
  graph: FactoryGraph;
  simulation: SimulationState;
  simulationRunning: boolean;
  lastError: GraphError | null;
  libraryOpen: boolean;
  selectedNodeId: string | null;
  onSetLibraryOpen: (open: boolean) => void;
  onToggleSimulation: () => void;
  onSelectNode: (nodeId: string | null) => void;
  onAddMachine: (machineId: string, position: { x: number; y: number }) => void;
  onConnect: (source: PortEndpoint, target: PortEndpoint, resourceId?: string) => void;
  onDisconnectEdge: (edgeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onToggleEnabled: (nodeId: string) => void;
  onMoveNode: (nodeId: string, position: { x: number; y: number }) => void;
  onClearError: () => void;
  onGoToPowerHouse: () => void;
}

interface WireDragState {
  source: PortEndpoint;
  direction: "input" | "output";
  startClientX: number;
  startClientY: number;
  currentX: number;
  currentY: number;
  hoveredTarget: PortEndpoint | null;
}

const NODE_WIDTH = 240;

const CATEGORIES = [
  { id: "extraction", label: "Mining & Extraction", icon: "⛏" },
  { id: "processing", label: "Processing", icon: "⚙" },
  { id: "metallurgy", label: "Metallurgy", icon: "♨" },
  { id: "chemicals", label: "Chemicals & Petrochemicals", icon: "⚗" },
  { id: "electronics", label: "Electronics", icon: "▦" },
  { id: "manufacturing", label: "Manufacturing", icon: "🏭" },
  { id: "logistics", label: "Logistics & Buffers", icon: "⇄" }
] as const;

const machineById = new Map(machines.map((m) => [m.id, m]));
const resourceById = new Map(resources.map((r) => [r.id, r]));
const recipeById = new Map(recipes.map((r) => [r.id, r]));

export default function FactoryWorkspace({
  graph,
  simulation,
  simulationRunning,
  lastError,
  libraryOpen,
  selectedNodeId,
  onSetLibraryOpen,
  onToggleSimulation,
  onSelectNode,
  onAddMachine,
  onConnect,
  onDisconnectEdge,
  onDeleteNode,
  onToggleEnabled,
  onMoveNode,
  onClearError,
  onGoToPowerHouse
}: FactoryWorkspaceProps) {
  const [libraryQuery, setLibraryQuery] = useState("");
  const [connectionSource, setConnectionSource] = useState<PortEndpoint | null>(null);
  const [pendingConnection, setPendingConnection] = useState<{ source: PortEndpoint; target: PortEndpoint; resources: string[] } | null>(null);
  const [wireDrag, setWireDrag] = useState<WireDragState | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 32, y: 32 });

  const worldRef = useRef<HTMLDivElement | null>(null);
  const portRefs = useRef(new Map<string, HTMLButtonElement>());
  const panRef = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number } | null>(null);
  const dragRef = useRef<{ nodeId: string; pointerId: number; startX: number; startY: number; nodeX: number; nodeY: number } | null>(null);

  const placedMachines = useMemo(
    () =>
      graph.nodes
        .map((node) => ({ node, machine: machineById.get(node.machineId) }))
        .filter((item): item is { node: GraphNode; machine: MachineDefinition } => Boolean(item.machine && item.machine.sector !== "power")),
    [graph.nodes]
  );

  const factoryNodeIds = useMemo(() => new Set(placedMachines.map(({ node }) => node.id)), [placedMachines]);
  const factoryEdges = useMemo(
    () => graph.edges.filter((edge) => factoryNodeIds.has(edge.fromNodeId) && factoryNodeIds.has(edge.toNodeId)),
    [graph.edges, factoryNodeIds]
  );

  const totals = useMemo(() => {
    let active = 0;
    let waiting = 0;
    let noPower = 0;
    let paused = 0;
    let powerDemand = 0;
    let maintenance = 0;
    let storedUnits = 0;
    let cycles = 0;

    for (const { node, machine } of placedMachines) {
      maintenance += machine.maintenancePerMinute;
      if (node.enabled) powerDemand += machine.powerDemandMw;
      const status = simulation.machineStatus[node.id]?.state ?? (node.enabled ? "idle" : "paused");
      if (!node.enabled || status === "paused") paused += 1;
      else if (status === "no-power") noPower += 1;
      else if (status === "waiting-input" || status === "waiting-output") waiting += 1;
      else if (status === "extracting" || status === "processing") active += 1;

      const nodeInv = simulation.inventory[node.id];
      if (nodeInv) {
        for (const amt of Object.values(nodeInv)) storedUnits += amt;
      }
      cycles += simulation.cyclesCompleted[node.id] ?? 0;
    }

    const totalProduced = Object.values(simulation.produced).reduce((sum, val) => sum + val, 0);
    const totalTransferred = Object.values(simulation.transferred).reduce((sum, val) => sum + val, 0);
    return { active, waiting, noPower, paused, powerDemand, maintenance, storedUnits, cycles, totalProduced, totalTransferred };
  }, [placedMachines, simulation]);

  const setPortRef = (nodeId: string, portId: string) => (el: HTMLButtonElement | null) => {
    const key = `${nodeId}:${portId}`;
    if (el) portRefs.current.set(key, el);
    else portRefs.current.delete(key);
  };

  const getPortWorldPos = (nodeId: string, portId: string, direction: "input" | "output"): { x: number; y: number } => {
    const node = graph.nodes.find((n) => n.id === nodeId);
    const machine = node ? machineById.get(node.machineId) : undefined;
    const portIndex = machine ? Math.max(0, machine.ports.findIndex((p) => p.id === portId)) : 0;
    const baseX = node?.x ?? 0;
    const baseY = node?.y ?? 0;

    const portEl = portRefs.current.get(`${nodeId}:${portId}`);
    if (portEl && portEl.offsetHeight > 0) {
      let offsetY = 0;
      let cursor: HTMLElement | null = portEl;
      while (cursor && !cursor.classList.contains("graph-node")) {
        offsetY += cursor.offsetTop;
        cursor = cursor.offsetParent as HTMLElement | null;
      }
      return {
        x: direction === "output" ? baseX + NODE_WIDTH : baseX,
        y: baseY + offsetY + portEl.offsetHeight / 2
      };
    }

    return {
      x: direction === "output" ? baseX + NODE_WIDTH : baseX,
      y: baseY + 76 + portIndex * 36
    };
  };

  const arePortsCompatible = (a: PortEndpoint, aDir: "input" | "output", b: PortEndpoint, bDir: "input" | "output"): string[] => {
    if (a.nodeId === b.nodeId || aDir === bDir) return [];
    const nodeA = graph.nodes.find((n) => n.id === a.nodeId);
    const nodeB = graph.nodes.find((n) => n.id === b.nodeId);
    const portA = machineById.get(nodeA?.machineId ?? "")?.ports.find((p) => p.id === a.portId);
    const portB = machineById.get(nodeB?.machineId ?? "")?.ports.find((p) => p.id === b.portId);
    if (!portA || !portB) return [];
    return portA.accepts.filter((r) => portB.accepts.includes(r));
  };

  const finalizeConnection = (epA: PortEndpoint, dirA: "input" | "output", epB: PortEndpoint, dirB: "input" | "output") => {
    if (dirA === dirB) return;
    const source = dirA === "output" ? epA : epB;
    const target = dirA === "output" ? epB : epA;
    const shared = arePortsCompatible(source, "output", target, "input");
    if (shared.length > 1) {
      setConnectionSource(source);
      setPendingConnection({ source, target, resources: shared });
      return;
    }
    onConnect(source, target, shared[0]);
    setConnectionSource(null);
    setPendingConnection(null);
  };

  const handlePortClick = (endpoint: PortEndpoint, direction: "input" | "output") => {
    if (direction === "output") {
      setConnectionSource(endpoint);
      setPendingConnection(null);
      onClearError();
      return;
    }
    if (!connectionSource) return;
    finalizeConnection(connectionSource, "output", endpoint, "input");
  };

  const handlePortPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, endpoint: PortEndpoint, direction: "input" | "output") => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const pos = getPortWorldPos(endpoint.nodeId, endpoint.portId, direction);
    onClearError();
    setWireDrag({
      source: endpoint,
      direction,
      startClientX: event.clientX,
      startClientY: event.clientY,
      currentX: pos.x,
      currentY: pos.y,
      hoveredTarget: null
    });
  };

  useEffect(() => {
    if (!wireDrag) return;
    const onMove = (event: PointerEvent) => {
      const worldEl = worldRef.current;
      let worldX = wireDrag.currentX;
      let worldY = wireDrag.currentY;
      if (worldEl) {
        const rect = worldEl.getBoundingClientRect();
        worldX = (event.clientX - rect.left) / zoom;
        worldY = (event.clientY - rect.top) / zoom;
      }
      let hoveredTarget: PortEndpoint | null = null;
      const elements = document.elementsFromPoint(event.clientX, event.clientY);
      for (const el of elements) {
        const portButton = el.closest<HTMLElement>("[data-port-node][data-port-id][data-port-dir]");
        if (!portButton) continue;
        const targetNodeId = portButton.dataset.portNode!;
        const targetPortId = portButton.dataset.portId!;
        const targetDir = portButton.dataset.portDir as "input" | "output";
        const candidate: PortEndpoint = { nodeId: targetNodeId, portId: targetPortId };
        if (arePortsCompatible(wireDrag.source, wireDrag.direction, candidate, targetDir).length > 0) {
          hoveredTarget = candidate;
          const snapPos = getPortWorldPos(targetNodeId, targetPortId, targetDir);
          worldX = snapPos.x;
          worldY = snapPos.y;
        }
        break;
      }
      setWireDrag((prev) => (prev ? { ...prev, currentX: worldX, currentY: worldY, hoveredTarget } : null));
    };

    const onUp = (event: PointerEvent) => {
      const distance = Math.hypot(event.clientX - wireDrag.startClientX, event.clientY - wireDrag.startClientY);
      const target = wireDrag.hoveredTarget;
      const source = wireDrag.source;
      const sourceDir = wireDrag.direction;
      setWireDrag(null);
      if (distance < 6) {
        // Click fallback is handled by onClick on the button.
        return;
      }
      if (target) {
        finalizeConnection(source, sourceDir, target, sourceDir === "output" ? "input" : "output");
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  });

  const chooseConnectionResource = (resourceId: string) => {
    if (!pendingConnection) return;
    onConnect(pendingConnection.source, pendingConnection.target, resourceId);
    setConnectionSource(null);
    setPendingConnection(null);
  };

  const buildMachine = (machineId: string) => {
    const index = placedMachines.length;
    onAddMachine(machineId, { x: 40 + (index % 3) * 290, y: 40 + Math.floor(index / 3) * 250 });
  };

  const handleNodePointerDown = (event: ReactPointerEvent<HTMLDivElement>, node: { id: string; x: number; y: number }) => {
    if ((event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { nodeId: node.id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, nodeX: node.x, nodeY: node.y };
  };

  const handleNodePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    onMoveNode(drag.nodeId, { x: drag.nodeX + (event.clientX - drag.startX) / zoom, y: drag.nodeY + (event.clientY - drag.startY) / zoom });
  };

  const handleNodePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const handleCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(".graph-node") || (event.target as HTMLElement).closest(".edge-chip")) return;
    panRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, panX: pan.x, panY: pan.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleCanvasPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = panRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPan({ x: drag.panX + event.clientX - drag.startX, y: drag.panY + event.clientY - drag.startY });
  };

  const handleCanvasPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (panRef.current?.pointerId === event.pointerId) panRef.current = null;
  };

  const handleCanvasWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    event.preventDefault();
    setZoom((current) => Math.min(1.6, Math.max(0.45, current * (event.deltaY < 0 ? 1.08 : 0.92))));
  };

  const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedMachine = selectedNode ? machineById.get(selectedNode.machineId) ?? null : null;
  const selectedRecipes = selectedMachine ? recipes.filter((recipe) => selectedMachine.recipeIds.includes(recipe.id)) : [];
  const selectedConnections = selectedNode ? graph.edges.filter((edge) => edge.fromNodeId === selectedNode.id || edge.toNodeId === selectedNode.id) : [];

  const productionCatalogue = useMemo(
    () => machines.filter((m) => m.sector !== "power" && m.sector !== "support"),
    []
  );
  const filteredQuery = libraryQuery.trim().toLowerCase();

  const renderWirePath = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = Math.max(48, Math.abs(x2 - x1) * 0.45);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  const activeSource = wireDrag ? { endpoint: wireDrag.source, direction: wireDrag.direction } : connectionSource ? { endpoint: connectionSource, direction: "output" as const } : null;

  return (
    <section className="workspace">
      <aside className={`machine-library ${libraryOpen ? "open" : ""}`}>
        <div className="panel-heading">
          <div>
            <small className="eyebrow">BUILD</small>
            <h2>Machine library</h2>
          </div>
          <button className="icon-button" onClick={() => onSetLibraryOpen(false)} aria-label="Close machine library">×</button>
        </div>
        <div className="machine-list" aria-label="Available machine catalogue">
          <div className="catalogue-summary">
            <strong>{machines.filter((machine) => machine.sector !== "power").length} machines</strong>
            <span>Place machines on the canvas, then drag a line from an OUT port to an IN port to wire resources.</span>
          </div>
          <label className="library-search">
            <input
              type="search"
              placeholder="Filter machines..."
              aria-label="Filter machine library"
              value={libraryQuery}
              onChange={(event) => setLibraryQuery(event.target.value)}
            />
          </label>
          {CATEGORIES.map((category) => {
            const categoryMachines = productionCatalogue.filter(
              (machine) =>
                machine.sector === category.id &&
                (!filteredQuery ||
                  machine.name.toLowerCase().includes(filteredQuery) ||
                  machine.description.toLowerCase().includes(filteredQuery))
            );
            if (!categoryMachines.length) return null;
            return (
              <details className="machine-category" key={category.id} open={category.id === "extraction" || Boolean(filteredQuery)}>
                <summary className="machine-category-heading">
                  <span className="machine-category-icon" aria-hidden="true">{category.icon}</span>
                  <strong>{category.label}</strong>
                  <span className="machine-category-count">{categoryMachines.length}</span>
                  <span className="machine-category-chevron" aria-hidden="true">⌄</span>
                </summary>
                <div className="machine-category-items">
                  {categoryMachines.map((machine) => (
                    <article className="machine-card" key={machine.id}>
                      <div className="machine-card-top">
                        <strong>{machine.name}</strong>
                        <span className="machine-sector">{machine.sector}</span>
                      </div>
                      <p>{machine.description}</p>
                      <div className="machine-meta">
                        <span>LEVEL {String(machine.unlockLevel).padStart(2, "0")}</span>
                        <span>₡{machine.buildCost.toLocaleString("en-US")}</span>
                        <span>{machine.powerDemandMw} MW</span>
                        <span>{machine.ports.filter((p) => p.direction === "input").length} IN / {machine.ports.filter((p) => p.direction === "output").length} OUT</span>
                      </div>
                      <button className="build-machine-button" onClick={() => buildMachine(machine.id)}>
                        <span aria-hidden="true">＋</span> Build {machine.name}
                      </button>
                    </article>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      </aside>

      <div className="canvas-area">
        <div className="canvas-toolbar">
          <div className="canvas-title">
            <span className={simulationRunning ? "live-dot" : "live-dot paused"} />
            Factory
            <span className="subtle-separator">/</span>
            <span className="muted">Node workspace</span>
          </div>
          <div className="canvas-actions">
            <div className="zoom-controls" aria-label="Canvas zoom controls">
              <button onClick={() => setZoom((value) => Math.max(0.45, Number((value - 0.1).toFixed(2))))} aria-label="Zoom out">−</button>
              <span>{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((value) => Math.min(1.6, Number((value + 0.1).toFixed(2))))} aria-label="Zoom in">＋</button>
              <button onClick={() => { setZoom(1); setPan({ x: 32, y: 32 }); }} aria-label="Reset canvas view">Reset</button>
            </div>
            <button
              className={`simulation-button ${simulationRunning ? "running" : ""}`}
              onClick={onToggleSimulation}
              aria-label={simulationRunning ? "Pause simulation" : "Run simulation"}
            >
              {simulationRunning ? "Ⅱ Pause" : "▶ Run"}
            </button>
            <button className="primary-button" onClick={() => onSetLibraryOpen(!libraryOpen)}>
              <span>＋</span> Machine library
            </button>
          </div>
        </div>

        <div className="factory-totals-bar" aria-label="Factory totals">
          <span><strong>{placedMachines.length}</strong> nodes ({totals.active} active · {totals.waiting} waiting · {totals.paused} paused)</span>
          <span aria-hidden="true">·</span>
          <span><strong>{factoryEdges.length}</strong> wires</span>
          <span aria-hidden="true">·</span>
          <span><strong>{totals.totalProduced.toFixed(1)}</strong> produced</span>
          <span aria-hidden="true">·</span>
          <span><strong>{totals.storedUnits.toFixed(1)}</strong> stored</span>
          <span aria-hidden="true">·</span>
          <span><strong>{totals.powerDemand.toFixed(1)} MW</strong> demand</span>
          <span aria-hidden="true">·</span>
          <span><strong>₡{totals.maintenance.toLocaleString("en-US")}/min</strong> upkeep</span>
          {totals.noPower > 0 && (
            <button className="totals-power-alert" onClick={onGoToPowerHouse}>
              {totals.noPower} unpowered — Open Power House →
            </button>
          )}
        </div>

        {lastError && (
          <div className="graph-alert" role="alert">
            <span>{lastError.message}</span>
            <button onClick={onClearError} aria-label="Dismiss graph error">×</button>
          </div>
        )}

        {(connectionSource || wireDrag) && (
          <div className="connection-hint" role="status">
            {pendingConnection ? (
              <>
                Choose the resource for this connection:{" "}
                {pendingConnection.resources.map((resourceId) => (
                  <button key={resourceId} onClick={() => chooseConnectionResource(resourceId)}>
                    {resourceId}
                  </button>
                ))}
              </>
            ) : wireDrag ? (
              <>Drag onto a highlighted compatible port and release to connect.</>
            ) : (
              <>Select a compatible input port to connect from {connectionSource?.nodeId} (or drag between any OUT and IN ports).</>
            )}
            <button onClick={() => { setConnectionSource(null); setPendingConnection(null); setWireDrag(null); }}>Cancel</button>
          </div>
        )}

        <div
          className="factory-canvas graph-canvas"
          aria-label="Factory node canvas"
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          onWheel={handleCanvasWheel}
        >
          <div ref={worldRef} className="graph-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
            <svg className="graph-edges" aria-hidden="true">
              {factoryEdges.map((edge: GraphEdge) => {
                const start = getPortWorldPos(edge.fromNodeId, edge.fromPortId, "output");
                const end = getPortWorldPos(edge.toNodeId, edge.toPortId, "input");
                const d = renderWirePath(start.x, start.y, end.x, end.y);
                const sourceActive = (simulation.inventory[edge.fromNodeId]?.[edge.resourceId] ?? 0) > 0;
                return (
                  <g key={edge.id} className={simulationRunning && sourceActive ? "edge-flowing" : ""}>
                    <path d={d} />
                    <circle cx={start.x} cy={start.y} r={4} className="edge-endpoint" />
                    <circle cx={end.x} cy={end.y} r={4} className="edge-endpoint" />
                  </g>
                );
              })}
              {wireDrag && (() => {
                const start = getPortWorldPos(wireDrag.source.nodeId, wireDrag.source.portId, wireDrag.direction);
                const d = wireDrag.direction === "output"
                  ? renderWirePath(start.x, start.y, wireDrag.currentX, wireDrag.currentY)
                  : renderWirePath(wireDrag.currentX, wireDrag.currentY, start.x, start.y);
                return (
                  <g className="wire-preview">
                    <path d={d} />
                    <circle cx={wireDrag.currentX} cy={wireDrag.currentY} r={5} />
                  </g>
                );
              })()}
            </svg>

            {factoryEdges.map((edge) => {
              const start = getPortWorldPos(edge.fromNodeId, edge.fromPortId, "output");
              const end = getPortWorldPos(edge.toNodeId, edge.toPortId, "input");
              const midX = (start.x + end.x) / 2;
              const midY = (start.y + end.y) / 2;
              const resourceName = resourceById.get(edge.resourceId)?.name ?? edge.resourceId;
              return (
                <div className="edge-chip" key={`chip-${edge.id}`} style={{ left: midX, top: midY }}>
                  <span>{resourceName} · {edge.maxRatePerSecond.toFixed(1)}/s</span>
                  <button
                    type="button"
                    aria-label={`Disconnect ${edge.resourceId} from ${edge.fromNodeId} to ${edge.toNodeId}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDisconnectEdge(edge.id);
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}

            {placedMachines.map(({ node, machine }) => {
              const nodeInventory = simulation.inventory[node.id] ?? {};
              const nodeStockTotal = Object.values(nodeInventory).reduce((sum, amt) => sum + amt, 0);
              const nodeCycles = simulation.cyclesCompleted[node.id] ?? 0;
              const activeRecipe = simulation.activeRecipes[node.id];
              const recipeDef = activeRecipe ? recipeById.get(activeRecipe.recipeId) : undefined;
              const progressPct = activeRecipe && recipeDef
                ? Math.min(100, Math.max(0, ((recipeDef.durationSeconds - activeRecipe.remainingSeconds) / recipeDef.durationSeconds) * 100))
                : 0;
              const statusState = simulation.machineStatus[node.id]?.state ?? (node.enabled ? "idle" : "paused");

              return (
                <article
                  className={`graph-node ${node.enabled ? "" : "paused"} ${selectedNodeId === node.id ? "selected" : ""}`}
                  key={node.id}
                  style={{ left: node.x, top: node.y }}
                >
                  <div
                    className="graph-node-heading"
                    onPointerDown={(event) => handleNodePointerDown(event, node)}
                    onPointerMove={handleNodePointerMove}
                    onPointerUp={handleNodePointerUp}
                    onPointerCancel={handleNodePointerUp}
                  >
                    <span className="node-status" />
                    <div>
                      <strong>{machine.name}</strong>
                      <small>{node.id} · {machine.sector}</small>
                    </div>
                    <span className={`runtime-pill runtime-${statusState}`}>{statusState}</span>
                  </div>

                  {activeRecipe && recipeDef && (
                    <div className="node-progress">
                      <div>
                        <span>{recipeDef.name}</span>
                        <b>{Math.round(progressPct)}%</b>
                      </div>
                      <div className="node-progress-track"><i style={{ width: `${progressPct}%` }} /></div>
                    </div>
                  )}

                  <div className="node-ports">
                    {machine.ports.map((port) => {
                      const endpoint: PortEndpoint = { nodeId: node.id, portId: port.id };
                      const isCompatible = activeSource
                        ? arePortsCompatible(activeSource.endpoint, activeSource.direction, endpoint, port.direction).length > 0
                        : false;
                      const isSnapTarget =
                        wireDrag?.hoveredTarget?.nodeId === node.id && wireDrag?.hoveredTarget?.portId === port.id;
                      const isSelectedSource =
                        (wireDrag?.source.nodeId === node.id && wireDrag?.source.portId === port.id) ||
                        (connectionSource?.nodeId === node.id && connectionSource?.portId === port.id);
                      return (
                        <button
                          key={port.id}
                          ref={setPortRef(node.id, port.id)}
                          data-port-node={node.id}
                          data-port-id={port.id}
                          data-port-dir={port.direction}
                          className={`node-port ${port.direction} ${isCompatible ? "port-compatible" : ""} ${isSnapTarget ? "port-snap-target" : ""} ${isSelectedSource ? "port-source-active" : ""}`}
                          aria-label={`${port.direction === "output" ? "Output" : "Input"} ${port.accepts.join(", ")} from ${node.id}`}
                          onPointerDown={(event) => handlePortPointerDown(event, endpoint, port.direction)}
                          onClick={() => handlePortClick(endpoint, port.direction)}
                          title={`${port.direction}: ${port.accepts.join(", ")} · ${port.ratePerSecond}/s (drag or click to connect)`}
                        >
                          {port.direction === "input" && <i className="port-handle" aria-hidden="true" />}
                          <span>{port.direction === "output" ? "OUT" : "IN"}</span>
                          <b className="port-label">{port.accepts.join(" / ")}</b>
                          {port.direction === "output" && <i className="port-handle" aria-hidden="true" />}
                        </button>
                      );
                    })}
                    {machine.ports.length === 0 && (
                      <small className="no-ports">Support module — operates site-wide when powered.</small>
                    )}
                  </div>

                  <div className="node-stock-strip">
                    <span>Stock: <strong>{nodeStockTotal.toFixed(1)}</strong></span>
                    {nodeCycles > 0 && <span>Cycles: <strong>{nodeCycles}</strong></span>}
                    {Object.entries(nodeInventory).slice(0, 2).map(([resId, amt]) => (
                      <span key={resId} className="node-stock-item">{resId.replaceAll("_", " ")} {amt.toFixed(1)}</span>
                    ))}
                  </div>

                  <div className="graph-node-footer">
                    <span>{machine.powerDemandMw} MW · ₡{machine.buildCost.toLocaleString("en-US")}</span>
                    <div>
                      <button onClick={() => onSelectNode(node.id)}>Inspect</button>
                      <button onClick={() => onToggleEnabled(node.id)}>{node.enabled ? "Pause" : "Resume"}</button>
                      <button
                        className="danger-action"
                        onClick={() => {
                          onDeleteNode(node.id);
                          if (selectedNodeId === node.id) onSelectNode(null);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            {placedMachines.length === 0 && (
              <div className="canvas-empty">
                <div className="empty-grid-icon"><span>＋</span></div>
                <h1>Build your first production node.</h1>
                <p>Place machines, drag lines between compatible resource ports, and monitor live production totals.</p>
                <button className="primary-button large" onClick={() => onSetLibraryOpen(true)}>
                  Open machine library <span>→</span>
                </button>
                <small>GRAPH ENGINE · PRODUCTION SIMULATION READY</small>
              </div>
            )}
          </div>
          <div className="canvas-coordinates">
            PLOT A-01 <span>·</span> {placedMachines.length} NODES <span>·</span> {factoryEdges.length} EDGES <span>·</span> {totals.totalProduced.toFixed(1)} PRODUCED
          </div>
        </div>
      </div>

      {selectedNode && selectedMachine && (
        <aside className="machine-inspector" aria-label="Machine inspector">
          <div className="inspector-heading">
            <div>
              <small className="eyebrow">NODE INSPECTOR</small>
              <h2>{selectedMachine.name}</h2>
              <span>{selectedNode.id} · {selectedMachine.sector}</span>
            </div>
            <button className="icon-button" onClick={() => onSelectNode(null)} aria-label="Close machine inspector">×</button>
          </div>
          <div className="inspector-status">
            <span className={selectedNode.enabled ? "status-enabled" : "status-paused"} />
            {selectedNode.enabled
              ? `Runtime: ${simulation.machineStatus[selectedNode.id]?.state ?? "idle"}`
              : "Operating state: paused"}
          </div>
          <div className="inspector-metrics">
            <div><small>POWER DEMAND</small><strong>{selectedMachine.powerDemandMw} MW</strong></div>
            <div><small>MAINTENANCE</small><strong>₡{selectedMachine.maintenancePerMinute.toLocaleString("en-US")}/min</strong></div>
            <div><small>BUILD COST</small><strong>₡{selectedMachine.buildCost.toLocaleString("en-US")}</strong></div>
            <div>
              <small>TOTAL STORED</small>
              <strong>{Object.values(simulation.inventory[selectedNode.id] ?? {}).reduce((s, v) => s + v, 0).toFixed(2)} units</strong>
            </div>
          </div>
          <section className="inspector-section">
            <h3>Local inventory <span>{Object.keys(simulation.inventory[selectedNode.id] ?? {}).length} types</span></h3>
            {Object.entries(simulation.inventory[selectedNode.id] ?? {}).length ? (
              Object.entries(simulation.inventory[selectedNode.id] ?? {}).map(([resourceId, amount]) => (
                <div className="inventory-row" key={resourceId}>
                  <strong>{resourceId.replaceAll("_", " ")}</strong>
                  <span>{amount.toFixed(2)}</span>
                </div>
              ))
            ) : (
              <p className="inspector-empty">No stored resources yet. Run the simulation to begin production.</p>
            )}
          </section>
          <section className="inspector-section">
            <h3>Production record <span>{simulation.cyclesCompleted[selectedNode.id] ?? 0} cycles</span></h3>
            <p className="inspector-empty">Elapsed factory time: {simulation.elapsedSeconds.toFixed(1)} seconds</p>
          </section>
          <section className="inspector-section">
            <h3>Resource ports <span>{selectedMachine.ports.length}</span></h3>
            {selectedMachine.ports.length ? (
              selectedMachine.ports.map((port) => {
                const connected = selectedConnections.some(
                  (edge) =>
                    (edge.fromNodeId === selectedNode.id && edge.fromPortId === port.id) ||
                    (edge.toNodeId === selectedNode.id && edge.toPortId === port.id)
                );
                return (
                  <div className="inspector-port" key={port.id}>
                    <span className={port.direction}>{port.direction === "input" ? "IN" : "OUT"}</span>
                    <div>
                      <strong>{port.accepts.join(", ")}</strong>
                      <small>{port.ratePerSecond.toFixed(2)} units/s · {connected ? "Connected" : "Not connected"}</small>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="inspector-empty">This infrastructure node has no resource ports defined yet.</p>
            )}
          </section>
          <section className="inspector-section">
            <h3>Production recipes <span>{selectedRecipes.length}</span></h3>
            {selectedRecipes.length ? (
              selectedRecipes.map((recipe) => (
                <div className="inspector-recipe" key={recipe.id}>
                  <strong>{recipe.name}</strong>
                  <small>{recipe.durationSeconds}s cycle · {recipe.powerDemandMw} MW</small>
                  <p>Inputs: {recipe.inputs.map((item) => `${item.amount} ${item.resourceId}`).join(", ") || "None"}</p>
                  <p>Outputs: {recipe.outputs.map((item) => `${item.amount} ${item.resourceId}`).join(", ") || "None"}</p>
                </div>
              ))
            ) : (
              <p className="inspector-empty">No production recipe assigned to this machine.</p>
            )}
          </section>
          <section className="inspector-section">
            <h3>Connections <span>{selectedConnections.length}</span></h3>
            {selectedConnections.length ? (
              selectedConnections.map((edge) => (
                <div className="inspector-connection inspector-connection-row" key={edge.id}>
                  <div>
                    <strong>{edge.resourceId}</strong>
                    <small>{edge.fromNodeId} → {edge.toNodeId} · {edge.maxRatePerSecond.toFixed(2)}/s</small>
                  </div>
                  <button className="danger-action" onClick={() => onDisconnectEdge(edge.id)}>Disconnect</button>
                </div>
              ))
            ) : (
              <p className="inspector-empty">No active resource connections.</p>
            )}
          </section>
          <div className="inspector-actions">
            <button onClick={() => onToggleEnabled(selectedNode.id)}>
              {selectedNode.enabled ? "Pause machine" : "Resume machine"}
            </button>
            <button
              className="danger-action"
              onClick={() => {
                onDeleteNode(selectedNode.id);
                onSelectNode(null);
              }}
            >
              Remove machine
            </button>
          </div>
        </aside>
      )}
    </section>
  );
}
