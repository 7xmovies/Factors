import { useEffect, useRef, useState } from "react";
import type { PointerEvent, WheelEvent } from "react";
import { machines, recipes } from "./content";
import { useGraphStore } from "./graph/store";
import type { PortEndpoint } from "./graph/types";
import { createSimulationState } from "./simulation/types";
import { tickSimulation } from "./simulation/engine";

type Screen = "factory" | "power" | "management";

const navigation: { id: Screen; label: string; icon: string }[] = [
  { id: "factory", label: "Factory", icon: "▦" },
  { id: "power", label: "Power House", icon: "ϟ" },
  { id: "management", label: "Management", icon: "⌂" }
];

function App() {
  const [screen, setScreen] = useState<Screen>("factory");
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulation, setSimulation] = useState(createSimulationState);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectionSource, setConnectionSource] = useState<PortEndpoint | null>(null);
  const [pendingConnection, setPendingConnection] = useState<{ source: PortEndpoint; target: PortEndpoint; resources: string[] } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 32, y: 32 });
  const panRef = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number } | null>(null);
  const dragRef = useRef<{ nodeId: string; pointerId: number; startX: number; startY: number; nodeX: number; nodeY: number } | null>(null);
  const graph = useGraphStore((state) => state.graph);
  const lastError = useGraphStore((state) => state.lastError);
  const addMachine = useGraphStore((state) => state.addMachine);
  const connect = useGraphStore((state) => state.connect);
  const deleteNode = useGraphStore((state) => state.deleteNode);
  const toggleEnabled = useGraphStore((state) => state.toggleEnabled);
  const moveNode = useGraphStore((state) => state.move);
  const clearError = useGraphStore((state) => state.clearError);
  useEffect(() => {
    if (!simulationRunning) return;
    const timer = window.setInterval(() => {
      setSimulation((current) => tickSimulation(graph, current, 0.25));
    }, 250);
    return () => window.clearInterval(timer);
  }, [graph, simulationRunning]);
  const currentTitle = navigation.find((item) => item.id === screen)?.label ?? "Factory";
  const placedMachines = graph.nodes.map((node) => ({
    node,
    machine: machines.find((machine) => machine.id === node.machineId)
  })).filter((item) => item.machine);

  const buildMachine = (machineId: string) => {
    const index = graph.nodes.length;
    addMachine(machineId, { x: 32 + (index % 3) * 270, y: 32 + Math.floor(index / 3) * 230 });
  };

  const handlePortClick = (endpoint: PortEndpoint, direction: "input" | "output") => {
    if (direction === "output") {
      setConnectionSource(endpoint);
      setPendingConnection(null);
      clearError();
      return;
    }
    if (!connectionSource) return;
    const sourceNode = graph.nodes.find((node) => node.id === connectionSource.nodeId);
    const targetNode = graph.nodes.find((node) => node.id === endpoint.nodeId);
    const sourceMachine = machines.find((machine) => machine.id === sourceNode?.machineId);
    const targetMachine = machines.find((machine) => machine.id === targetNode?.machineId);
    const sourcePort = sourceMachine?.ports.find((port) => port.id === connectionSource.portId);
    const targetPort = targetMachine?.ports.find((port) => port.id === endpoint.portId);
    const resources = sourcePort?.accepts.filter((resourceId) => targetPort?.accepts.includes(resourceId)) ?? [];
    if (resources.length > 1) {
      setPendingConnection({ source: connectionSource, target: endpoint, resources });
      return;
    }
    connect(connectionSource, endpoint, resources[0]);
    setConnectionSource(null);
    setPendingConnection(null);
  };

  const chooseConnectionResource = (resourceId: string) => {
    if (!pendingConnection) return;
    connect(pendingConnection.source, pendingConnection.target, resourceId);
    setConnectionSource(null);
    setPendingConnection(null);
  };

  const handleNodePointerDown = (event: PointerEvent<HTMLDivElement>, node: { id: string; x: number; y: number }) => {
    if ((event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { nodeId: node.id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, nodeX: node.x, nodeY: node.y };
  };

  const handleNodePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    moveNode(drag.nodeId, { x: drag.nodeX + (event.clientX - drag.startX) / zoom, y: drag.nodeY + (event.clientY - drag.startY) / zoom });
  };

  const handleNodePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const powerNodes = placedMachines.filter(({ machine }) => machine?.sector === "power");
  const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedMachine = selectedNode ? machines.find((machine) => machine.id === selectedNode.machineId) ?? null : null;
  const selectedRecipes = selectedMachine ? recipes.filter((recipe) => selectedMachine.recipeIds.includes(recipe.id)) : [];
  const selectedConnections = selectedNode ? graph.edges.filter((edge) => edge.fromNodeId === selectedNode.id || edge.toNodeId === selectedNode.id) : [];
  const handleCanvasPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(".graph-node")) return;
    panRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, panX: pan.x, panY: pan.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handleCanvasPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = panRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPan({ x: drag.panX + event.clientX - drag.startX, y: drag.panY + event.clientY - drag.startY });
  };
  const handleCanvasPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (panRef.current?.pointerId === event.pointerId) panRef.current = null;
  };
  const handleCanvasWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    event.preventDefault();
    setZoom((current) => Math.min(1.6, Math.max(0.45, current * (event.deltaY < 0 ? 1.08 : 0.92))));
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setScreen("factory")} aria-label="Go to factory workspace">
          <span className="brand-mark">N</span>
          <span className="brand-copy"><strong>NODEWORKS</strong><small>INDUSTRIAL NETWORK</small></span>
        </button>
        <div className="status-strip" aria-label="Factory status">
          <div className="status-item balance"><span className="status-icon">₡</span><span><small>BALANCE</small><strong>10,000</strong></span></div>
          <div className="status-item"><span className="status-icon power-icon">ϟ</span><span><small>INSTALLED NODES</small><strong>{graph.nodes.length}</strong></span></div>
          <div className="status-item generation"><span className="status-icon">⌁</span><span><small>CONNECTIONS</small><strong>{graph.edges.length}</strong></span></div>
          <span className={`preview-label ${simulationRunning ? "simulation-live" : ""}`}>{simulationRunning ? "SIMULATION RUNNING" : "SIMULATION PAUSED"}</span>
        </div>
        <button className="mobile-menu" onClick={() => setLibraryOpen((open) => !open)} aria-label="Toggle machine library">☰</button>
      </header>

      <nav className="workspace-nav" aria-label="Main workspaces">
        {navigation.map((item) => (
          <button key={item.id} className={`nav-item ${screen === item.id ? "active" : ""}`}
            onClick={() => { setScreen(item.id); setLibraryOpen(false); }}
            aria-current={screen === item.id ? "page" : undefined}>
            <span className="nav-icon">{item.icon}</span>{item.label}
          </button>
        ))}
        <div className="nav-spacer" />
        <span className="chapter-tag">CHAPTER 01 <b>·</b> FIRST LIGHT</span>
      </nav>

      {screen === "factory" ? (
        <section className="workspace">
          <aside className={`machine-library ${libraryOpen ? "open" : ""}`}>
            <div className="panel-heading">
              <div><small className="eyebrow">BUILD</small><h2>Machine library</h2></div>
              <button className="icon-button" onClick={() => setLibraryOpen(false)} aria-label="Close machine library">×</button>
            </div>
            <div className="machine-list" aria-label="Available machine catalogue">
              <div className="catalogue-summary"><strong>{machines.length} machines</strong><span>Select a machine to place it on the node canvas.</span></div>
              {machines.map((machine) => (
                <article className="machine-card" key={machine.id}>
                  <div className="machine-card-top"><strong>{machine.name}</strong><span className="machine-sector">{machine.sector}</span></div>
                  <p>{machine.description}</p>
                  <div className="machine-meta">
                    <span>LEVEL {String(machine.unlockLevel).padStart(2, "0")}</span>
                    <span>₡{machine.buildCost.toLocaleString("en-US")}</span>
                    <span>{machine.powerDemandMw} MW</span>
                  </div>
                  <button className="build-machine-button" onClick={() => buildMachine(machine.id)}>＋ Build {machine.name}</button>
                </article>
              ))}
            </div>
          </aside>

          <div className="canvas-area">
            <div className="canvas-toolbar">
              <div className="canvas-title"><span className="live-dot" />{currentTitle}<span className="subtle-separator">/</span><span className="muted">Node workspace</span></div>
              <div className="canvas-actions">
                <div className="zoom-controls" aria-label="Canvas zoom controls">
                  <button onClick={() => setZoom((value) => Math.max(0.45, Number((value - 0.1).toFixed(2))))} aria-label="Zoom out">−</button>
                  <span>{Math.round(zoom * 100)}%</span>
                  <button onClick={() => setZoom((value) => Math.min(1.6, Number((value + 0.1).toFixed(2))))} aria-label="Zoom in">＋</button>
                  <button onClick={() => { setZoom(1); setPan({ x: 32, y: 32 }); }} aria-label="Reset canvas view">Reset</button>
                </div>
                <button className={`simulation-button ${simulationRunning ? "running" : ""}`} onClick={() => setSimulationRunning((running) => !running)} aria-label={simulationRunning ? "Pause simulation" : "Run simulation"}>{simulationRunning ? "Ⅱ Pause" : "▶ Run"}</button>
                <button className="primary-button" onClick={() => setLibraryOpen((open) => !open)}><span>＋</span> Machine library</button>
              </div>
            </div>
            {lastError && <div className="graph-alert" role="alert"><span>{lastError.message}</span><button onClick={clearError} aria-label="Dismiss graph error">×</button></div>}
            {connectionSource && <div className="connection-hint" role="status">
              {pendingConnection ? <>Choose the resource for this connection: {pendingConnection.resources.map((resourceId) => <button key={resourceId} onClick={() => chooseConnectionResource(resourceId)}>{resourceId}</button>)}</> : <>Select a compatible input port to connect from {connectionSource.nodeId}.</>}
              <button onClick={() => { setConnectionSource(null); setPendingConnection(null); }}>Cancel</button>
            </div>}
            <div className="factory-canvas graph-canvas" aria-label="Factory node canvas"
              onPointerDown={handleCanvasPointerDown} onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp} onPointerCancel={handleCanvasPointerUp}
              onWheel={handleCanvasWheel}>
              <div className="graph-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
              <svg className="graph-edges" aria-hidden="true">
                {graph.edges.map((edge) => {
                  const from = graph.nodes.find((node) => node.id === edge.fromNodeId);
                  const to = graph.nodes.find((node) => node.id === edge.toNodeId);
                  if (!from || !to) return null;
                  return <g key={edge.id}><path d={`M ${from.x + 112} ${from.y + 112} C ${from.x + 180} ${from.y + 112}, ${to.x + 44} ${to.y + 112}, ${to.x + 112} ${to.y + 112}`} /><text x={(from.x + to.x) / 2 + 112} y={(from.y + to.y) / 2 + 102}>{edge.resourceId}</text></g>;
                })}
              </svg>
              {placedMachines.map(({ node, machine }) => machine && (
                <article className={`graph-node ${node.enabled ? "" : "paused"} ${selectedNodeId === node.id ? "selected" : ""}`} key={node.id} style={{ left: node.x, top: node.y }}>
                  <div className="graph-node-heading" onPointerDown={(event) => handleNodePointerDown(event, node)} onPointerMove={handleNodePointerMove} onPointerUp={handleNodePointerUp} onPointerCancel={handleNodePointerUp}><span className="node-status" /><div><strong>{machine.name}</strong><small>{node.id} · {machine.sector}</small></div><span className={`runtime-pill runtime-${simulation.machineStatus[node.id]?.state ?? "idle"}`}>{simulation.machineStatus[node.id]?.state ?? "idle"}</span></div>
                  <div className="node-ports">
                    {machine.ports.map((port) => (
                      <button key={port.id} className={`node-port ${port.direction}`}
                        aria-label={`${port.direction === "output" ? "Output" : "Input"} ${port.accepts.join(", ")} from ${node.id}`}
                        onClick={() => handlePortClick({ nodeId: node.id, portId: port.id }, port.direction)}
                        title={`${port.direction}: ${port.accepts.join(", ")} · ${port.ratePerSecond}/s`}>
                        <span>{port.direction === "output" ? "OUT" : "IN"}</span>{port.accepts.join(" / ")}
                      </button>
                    ))}
                    {machine.ports.length === 0 && <small className="no-ports">Infrastructure port configuration arrives with the power/logistics systems.</small>}
                  </div>
                  <div className="graph-node-footer">
                    <span>{machine.powerDemandMw} MW · ₡{machine.buildCost.toLocaleString("en-US")}</span>
                    <div><button onClick={() => setSelectedNodeId(node.id)}>Inspect</button><button onClick={() => toggleEnabled(node.id)}>{node.enabled ? "Pause" : "Resume"}</button><button className="danger-action" onClick={() => { deleteNode(node.id); if (selectedNodeId === node.id) setSelectedNodeId(null); }}>Delete</button></div>
                  </div>
                </article>
              ))}
              {graph.nodes.length === 0 && (
                <div className="canvas-empty">
                  <div className="empty-grid-icon"><span>＋</span></div>
                  <h1>Build your first production node.</h1>
                  <p>Place machines, connect compatible resource ports and start designing your industrial network.</p>
                  <button className="primary-button large" onClick={() => setLibraryOpen(true)}>Open machine library <span>→</span></button>
                  <small>GRAPH ENGINE · PRODUCTION SIMULATION READY</small>
                </div>
              )}
              <div className="canvas-coordinates">PLOT A-01 <span>·</span> {graph.nodes.length} NODES <span>·</span> {graph.edges.length} EDGES</div>
              </div>
            </div>
          </div>
          {selectedNode && selectedMachine && (
            <aside className="machine-inspector" aria-label="Machine inspector">
              <div className="inspector-heading">
                <div><small className="eyebrow">NODE INSPECTOR</small><h2>{selectedMachine.name}</h2><span>{selectedNode.id} · {selectedMachine.sector}</span></div>
                <button className="icon-button" onClick={() => setSelectedNodeId(null)} aria-label="Close machine inspector">×</button>
              </div>
              <div className="inspector-status"><span className={selectedNode.enabled ? "status-enabled" : "status-paused"} />{selectedNode.enabled ? `Runtime: ${simulation.machineStatus[selectedNode.id]?.state ?? "idle"}` : "Operating state: paused"}</div>
              <div className="inspector-metrics">
                <div><small>POWER DEMAND</small><strong>{selectedMachine.powerDemandMw} MW</strong></div>
                <div><small>MAINTENANCE</small><strong>₡{selectedMachine.maintenancePerMinute.toLocaleString("en-US")}/min</strong></div>
                <div><small>BUILD COST</small><strong>₡{selectedMachine.buildCost.toLocaleString("en-US")}</strong></div>
                <div><small>UNLOCK LEVEL</small><strong>{selectedMachine.unlockLevel}</strong></div>
              </div>
              <section className="inspector-section">
                <h3>Local inventory <span>{Object.keys(simulation.inventory[selectedNode.id] ?? {}).length} types</span></h3>
                {Object.entries(simulation.inventory[selectedNode.id] ?? {}).length ? Object.entries(simulation.inventory[selectedNode.id] ?? {}).map(([resourceId, amount]) => <div className="inventory-row" key={resourceId}><strong>{resourceId.replaceAll("_", " ")}</strong><span>{amount.toFixed(2)}</span></div>) : <p className="inspector-empty">No stored resources yet. Run the simulation to begin production.</p>}
              </section>
              <section className="inspector-section">
                <h3>Production record <span>{simulation.cyclesCompleted[selectedNode.id] ?? 0} cycles</span></h3>
                <p className="inspector-empty">Elapsed factory time: {simulation.elapsedSeconds.toFixed(1)} seconds</p>
              </section>
              <section className="inspector-section">
                <h3>Resource ports <span>{selectedMachine.ports.length}</span></h3>
                {selectedMachine.ports.length ? selectedMachine.ports.map((port) => {
                  const connected = selectedConnections.some((edge) => (edge.fromNodeId === selectedNode.id && edge.fromPortId === port.id) || (edge.toNodeId === selectedNode.id && edge.toPortId === port.id));
                  return <div className="inspector-port" key={port.id}><span className={port.direction}>{port.direction === "input" ? "IN" : "OUT"}</span><div><strong>{port.accepts.join(", ")}</strong><small>{port.ratePerSecond.toFixed(2)} units/s · {connected ? "Connected" : "Not connected"}</small></div></div>;
                }) : <p className="inspector-empty">This infrastructure node has no resource ports defined yet.</p>}
              </section>
              <section className="inspector-section">
                <h3>Production recipes <span>{selectedRecipes.length}</span></h3>
                {selectedRecipes.length ? selectedRecipes.map((recipe) => <div className="inspector-recipe" key={recipe.id}><strong>{recipe.name}</strong><small>{recipe.durationSeconds}s cycle · {recipe.powerDemandMw} MW</small><p>Inputs: {recipe.inputs.map((item) => item.resourceId).join(", ") || "None"}</p><p>Outputs: {recipe.outputs.map((item) => item.resourceId).join(", ") || "None"}</p></div>) : <p className="inspector-empty">No production recipe assigned to this machine.</p>}
              </section>
              <section className="inspector-section">
                <h3>Connections <span>{selectedConnections.length}</span></h3>
                {selectedConnections.length ? selectedConnections.map((edge) => <div className="inspector-connection" key={edge.id}><strong>{edge.resourceId}</strong><small>{edge.fromNodeId} → {edge.toNodeId}</small><small>Capacity {edge.maxRatePerSecond.toFixed(2)} units/s</small></div>) : <p className="inspector-empty">No active resource connections.</p>}
              </section>
              <div className="inspector-actions">
                <button onClick={() => toggleEnabled(selectedNode.id)}>{selectedNode.enabled ? "Pause machine" : "Resume machine"}</button>
                <button className="danger-action" onClick={() => { deleteNode(selectedNode.id); setSelectedNodeId(null); }}>Remove machine</button>
              </div>
            </aside>
          )}
        </section>
      ) : screen === "power" ? (
        <section className="management-screen">
          <div className="screen-heading"><div><small className="eyebrow">FACTORY INFRASTRUCTURE</small><h1>Power House</h1><p>Power House reads the same factory graph and will host generation, storage and grid controls.</p></div><span className="phase-pill">SHARED GRAPH</span></div>
          <div className="metric-grid">
            <Metric label="Power machines" value={String(powerNodes.length)} detail="Placed on the shared graph" />
            <Metric label="Factory nodes" value={String(graph.nodes.length)} detail="Across all workspaces" />
            <Metric label="Network edges" value={String(graph.edges.length)} detail="Shared graph connections" />
            <Metric label="Power dispatch" value="Not active" detail="Simulation arrives in Phase 5" />
          </div>
          <div className="feature-panel"><span className="feature-icon">ϟ</span><div><h2>One network, dedicated power workspace</h2><p>Power infrastructure will use the same node and connection data as the Factory workspace, with dedicated power controls and electrical network rules.</p></div></div>
          <div className="shared-node-list"><h2>Installed power infrastructure</h2>{powerNodes.length ? powerNodes.map(({ node, machine }) => <div key={node.id}>{machine?.name}<span>{node.id}</span></div>) : <p>No power machines placed yet. Build a Solar Array or another power machine from the Factory machine library.</p>}</div>
        </section>
      ) : (
        <section className="management-screen">
          <div className="screen-heading"><div><small className="eyebrow">SITE HEADQUARTERS</small><h1>Factory Management</h1><p>Review your industrial site, network footprint and operating performance.</p></div><span className="phase-pill">SHARED GRAPH</span></div>
          <div className="metric-grid">
            <Metric label="Factory plot" value="Starter" detail="Starting industrial property" />
            <Metric label="Installed machines" value={String(graph.nodes.length)} detail="Machine nodes on this site" />
            <Metric label="Connections" value={String(graph.edges.length)} detail="Typed resource links" />
            <Metric label="Factory level" value="01" detail="First Light" />
          </div>
          <div className="feature-panel"><span className="feature-icon">⌂</span><div><h2>Factory network overview</h2><p>Factory Management, Factory Workspace and Power House now read from one shared graph. Plot expansion and financial transactions will be added in later milestones.</p></div></div>
        </section>
      )}
      <footer className="bottom-bar"><span>NODEWORKS <b>0.1.0 GRAPH ENGINE</b></span><span>DESIGN BUILD <i>●</i></span></footer>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="metric-card"><small>{label}</small><strong>{value}</strong><span>{detail}</span></article>;
}

export default App;
