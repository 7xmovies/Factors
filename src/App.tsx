import { useEffect, useRef, useState } from "react";
import type { PointerEvent, WheelEvent } from "react";
import { economy as economyConfig, machines, recipes, resources } from "./content";
import { useGraphStore } from "./graph/store";
import type { PortEndpoint } from "./graph/types";
import { createSimulationState } from "./simulation/types";
import { tickSimulation } from "./simulation/engine";
import { dispatchPower } from "./power/engine";
import { createPowerRuntimeState, DEFAULT_POWER_SETTINGS } from "./power/types";
import type { PowerSettings } from "./power/types";
import { availableImportCredits, createEconomyState, formatCreditBalance, settleElectricity } from "./economy/types";
import type { EconomyState } from "./economy/types";
import { buyResource, configureAutoSell, deliverWarehouseStock, getMarketBuyPrice, getMarketPrice, getMarketSellPrice, getSellableMachineInventory, runAutomaticSales, sellResource, setAutoSellEnabled } from "./economy/market";

type Screen = "factory" | "power" | "market" | "management";

const navigation: { id: Screen; label: string; icon: string }[] = [
  { id: "factory", label: "Factory", icon: "▦" },
  { id: "power", label: "Power House", icon: "ϟ" },
  { id: "market", label: "Market", icon: "¤" },
  { id: "management", label: "Management", icon: "⌂" }
];

function App() {
  const [screen, setScreen] = useState<Screen>("factory");
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulation, setSimulation] = useState(createSimulationState);
  const [powerSettings, setPowerSettings] = useState<PowerSettings>(DEFAULT_POWER_SETTINGS);
  const [powerRuntimeState, setPowerRuntimeState] = useState(createPowerRuntimeState);
  const [economyState, setEconomyState] = useState(() => createEconomyState(economyConfig.startingBalance));
  const [marketResourceId, setMarketResourceId] = useState("iron_ore");
  const [marketQuantity, setMarketQuantity] = useState("10");
  const [marketSource, setMarketSource] = useState("warehouse");
  const [marketTargetNode, setMarketTargetNode] = useState("");
  const [marketNotice, setMarketNotice] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const simulationRef = useRef(simulation);
  const powerRef = useRef(powerRuntimeState);
  const economyRef = useRef<EconomyState>(economyState);
  simulationRef.current = simulation;
  powerRef.current = powerRuntimeState;
  economyRef.current = economyState;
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
      const previousPower = powerRef.current;
      const account = economyRef.current;
      const dispatch = dispatchPower(graph, simulationRef.current, previousPower, 0.25, powerSettings, {
        availableImportCredits: availableImportCredits(account)
      });
      const importedDelta = Math.max(0, dispatch.state.importedEnergyMwh - previousPower.importedEnergyMwh);
      const exportedDelta = Math.max(0, dispatch.state.exportedEnergyMwh - previousPower.exportedEnergyMwh);
      const tick = Math.round(dispatch.state.elapsedSeconds * 4);
      const settlement = settleElectricity(
        account,
        importedDelta,
        exportedDelta,
        powerSettings.importPricePerMwh,
        powerSettings.exportPricePerMwh,
        tick
      );
      economyRef.current = settlement.state;
      powerRef.current = dispatch.state;
      const nextSimulation = tickSimulation(graph, simulationRef.current, 0.25, { poweredNodeIds: dispatch.poweredNodeIds });
      const automaticSales = runAutomaticSales(settlement.state, graph, nextSimulation, tick);
      simulationRef.current = automaticSales.simulation;
      economyRef.current = automaticSales.state;
      setEconomyState(automaticSales.state);
      setPowerRuntimeState(dispatch.state);
      setSimulation(automaticSales.simulation);
    }, 250);
    return () => window.clearInterval(timer);
  }, [graph, simulationRunning, powerSettings]);
  const currentTitle = navigation.find((item) => item.id === screen)?.label ?? "Factory";
  const placedMachines = graph.nodes.map((node) => ({
    node,
    machine: machines.find((machine) => machine.id === node.machineId)
  })).filter((item) => item.machine);
  const factoryPlacedMachines = placedMachines.filter(({ machine }) => machine?.sector !== "power");
  const powerEquipment = machines.filter((machine) => ["solar_panel", "solar_farm", "wind_turbine", "battery_bank"].includes(machine.id));
  const factoryNodeIds = new Set(factoryPlacedMachines.map(({ node }) => node.id));
  const factoryEdges = graph.edges.filter((edge) => factoryNodeIds.has(edge.fromNodeId) && factoryNodeIds.has(edge.toNodeId));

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
  const buildPowerEquipment = (machineId: string) => {
    const index = powerNodes.length;
    addMachine(machineId, { x: 48 + (index % 3) * 260, y: 48 + Math.floor(index / 3) * 220 });
  };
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
  const marketResource = resources.find((resource) => resource.id === marketResourceId) ?? resources[0]!;
  const marketAmount = Number(marketQuantity);
  const marketBuyUnitPrice = getMarketBuyPrice(economyState, marketResourceId);
  const marketSellUnitPrice = getMarketSellPrice(economyState, marketResourceId);
  const marketBuyPreviewMilli = Math.round(marketBuyUnitPrice * (Number.isFinite(marketAmount) ? marketAmount : 0) * 1000);
  const marketSellPreviewMilli = Math.round(marketSellUnitPrice * (Number.isFinite(marketAmount) ? marketAmount : 0) * 1000);
  const machineStock = graph.nodes.filter((node) => (simulation.inventory[node.id]?.[marketResourceId] ?? 0) > 0);
  const sellableForSource = marketSource === "warehouse"
    ? (economyState.warehouseInventory[marketResourceId] ?? 0)
    : getSellableMachineInventory({ ...graph, nodes: graph.nodes.filter((node) => node.id === marketSource) }, simulation, marketResourceId);
  const updateAutoSellPolicy = (resourceId: string, patch: { enabled?: boolean; reserveQuantity?: number; minimumPrice?: number }) => {
    const updated = configureAutoSell(economyRef.current, resourceId, patch);
    economyRef.current = updated;
    setEconomyState(updated);
  };
  const toggleAutomaticSelling = () => {
    const updated = setAutoSellEnabled(economyRef.current, !economyRef.current.autoSellEnabled);
    economyRef.current = updated;
    setEconomyState(updated);
  };
  const performMarketBuy = () => {
    const tick = Math.floor(simulation.elapsedSeconds * 4) + economyState.ledger.length + 1;
    const result = buyResource(economyRef.current, marketResourceId, marketAmount, tick);
    if (!result.ok) { setMarketNotice({ kind: "error", message: result.error }); return; }
    economyRef.current = result.state;
    setEconomyState(result.state);
    setMarketNotice({ kind: "success", message: `Purchased ${marketAmount.toFixed(2)} ${marketResource.name} for ₡${result.totalCredits.toFixed(2)}. Stock is now in the central warehouse.` });
  };
  const performMarketSell = () => {
    const tick = Math.floor(simulation.elapsedSeconds * 4) + economyState.ledger.length + 1;
    const liveAvailable = marketSource === "warehouse"
      ? (economyRef.current.warehouseInventory[marketResourceId] ?? 0)
      : getSellableMachineInventory({ ...graph, nodes: graph.nodes.filter((node) => node.id === marketSource) }, simulationRef.current, marketResourceId);
    const result = sellResource(economyRef.current, marketResourceId, marketAmount, liveAvailable, tick, marketSource);
    if (!result.ok) { setMarketNotice({ kind: "error", message: result.error }); return; }
    if (marketSource !== "warehouse") {
      const nodeInventory = { ...(simulationRef.current.inventory[marketSource] ?? {}) };
      nodeInventory[marketResourceId] = Math.max(0, (nodeInventory[marketResourceId] ?? 0) - marketAmount);
      if (nodeInventory[marketResourceId] <= 1e-9) delete nodeInventory[marketResourceId];
      const nextSimulation = { ...simulationRef.current, inventory: { ...simulationRef.current.inventory, [marketSource]: nodeInventory } };
      simulationRef.current = nextSimulation;
      setSimulation(nextSimulation);
    }
    economyRef.current = result.state;
    setEconomyState(result.state);
    setMarketNotice({ kind: "success", message: `Sold ${marketAmount.toFixed(2)} ${marketResource.name} for ₡${result.totalCredits.toFixed(2)}.` });
  };
  const performWarehouseDelivery = () => {
    const target = graph.nodes.find((node) => node.id === marketTargetNode);
    const machine = target ? machines.find((item) => item.id === target.machineId) : undefined;
    if (!target || !machine || !machine.ports.some((port) => port.direction === "input" && port.accepts.includes(marketResourceId))) {
      setMarketNotice({ kind: "error", message: "Choose a machine with a compatible input port for this resource." });
      return;
    }
    const current = simulationRef.current.inventory[target.id]?.[marketResourceId] ?? 0;
    if (current + marketAmount > 1000 + 1e-9) {
      setMarketNotice({ kind: "error", message: "The machine's local storage cannot fit that delivery." });
      return;
    }
    const delivery = deliverWarehouseStock(economyRef.current, marketResourceId, marketAmount, target.id);
    if (!delivery.ok) { setMarketNotice({ kind: "error", message: delivery.error }); return; }
    const nextSimulation = {
      ...simulationRef.current,
      inventory: { ...simulationRef.current.inventory, [target.id]: { ...(simulationRef.current.inventory[target.id] ?? {}), [marketResourceId]: current + marketAmount } }
    };
    economyRef.current = delivery.state;
    simulationRef.current = nextSimulation;
    setEconomyState(delivery.state);
    setSimulation(nextSimulation);
    setMarketNotice({ kind: "success", message: `Delivered ${marketAmount.toFixed(2)} ${marketResource.name} to ${machine.name} (${target.id}).` });
  };


  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setScreen("factory")} aria-label="Go to factory workspace">
          <span className="brand-mark">N</span>
          <span className="brand-copy"><strong>NODEWORKS</strong><small>INDUSTRIAL NETWORK</small></span>
        </button>
        <div className="status-strip" aria-label="Factory status">
          <div className="status-item balance"><span className="status-icon">₡</span><span><small>BALANCE</small><strong>{formatCreditBalance(economyState.balanceMilliCredits)}</strong></span></div>
          <div className="status-item"><span className="status-icon power-icon">ϟ</span><span><small>POWER LOAD</small><strong>{powerRuntimeState.servedDemandMw.toFixed(1)} / {powerRuntimeState.totalDemandMw.toFixed(1)} MW</strong></span></div>
          <div className="status-item generation"><span className="status-icon">ϟ</span><span><small>POWER GEN</small><strong>{powerRuntimeState.totalGenerationMw.toFixed(1)} MW</strong></span></div>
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
              <div className="catalogue-summary"><strong>{machines.filter((machine) => machine.sector !== "power").length} machines</strong><span>Select a production machine to place it on the node canvas. Power equipment is installed in the Power House.</span></div>
              {([
                { id: "extraction", label: "Mining & Extraction", icon: "⛏" },
                { id: "processing", label: "Processing", icon: "⚙" },
                { id: "metallurgy", label: "Metallurgy", icon: "♨" },
                { id: "chemicals", label: "Chemicals & Petrochemicals", icon: "⚗" },
                { id: "electronics", label: "Electronics", icon: "▦" },
                { id: "manufacturing", label: "Manufacturing", icon: "🏭" }
              ] as const).map((category) => {
                const categoryMachines = machines.filter((machine) => machine.sector === category.id);
                if (!categoryMachines.length) return null;
                return (
                  <details className="machine-category" key={category.id} open={category.id === "extraction"}>
                    <summary className="machine-category-heading">
                      <span className="machine-category-icon" aria-hidden="true">{category.icon}</span>
                      <strong>{category.label}</strong>
                      <span className="machine-category-count">{categoryMachines.length}</span>
                      <span className="machine-category-chevron" aria-hidden="true">⌄</span>
                    </summary>
                    <div className="machine-category-items">
                      {categoryMachines.map((machine) => (
                        <article className="machine-card" key={machine.id}>
                          <div className="machine-card-top"><strong>{machine.name}</strong><span className="machine-sector">{machine.sector}</span></div>
                          <p>{machine.description}</p>
                          <div className="machine-meta">
                            <span>LEVEL {String(machine.unlockLevel).padStart(2, "0")}</span>
                            <span>₡{machine.buildCost.toLocaleString("en-US")}</span>
                            <span>{machine.powerDemandMw} MW</span>
                          </div>
                          <button className="build-machine-button" onClick={() => buildMachine(machine.id)}><span aria-hidden="true">＋</span> Build {machine.name}</button>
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
                {factoryEdges.map((edge) => {
                  const from = graph.nodes.find((node) => node.id === edge.fromNodeId);
                  const to = graph.nodes.find((node) => node.id === edge.toNodeId);
                  if (!from || !to) return null;
                  return <g key={edge.id}><path d={`M ${from.x + 112} ${from.y + 112} C ${from.x + 180} ${from.y + 112}, ${to.x + 44} ${to.y + 112}, ${to.x + 112} ${to.y + 112}`} /><text x={(from.x + to.x) / 2 + 112} y={(from.y + to.y) / 2 + 102}>{edge.resourceId}</text></g>;
                })}
              </svg>
              {factoryPlacedMachines.map(({ node, machine }) => machine && (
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
              {factoryPlacedMachines.length === 0 && (
                <div className="canvas-empty">
                  <div className="empty-grid-icon"><span>＋</span></div>
                  <h1>Build your first production node.</h1>
                  <p>Place machines, connect compatible resource ports and start designing your industrial network.</p>
                  <button className="primary-button large" onClick={() => setLibraryOpen(true)}>Open machine library <span>→</span></button>
                  <small>GRAPH ENGINE · PRODUCTION SIMULATION READY</small>
                </div>
              )}
              <div className="canvas-coordinates">PLOT A-01 <span>·</span> {factoryPlacedMachines.length} NODES <span>·</span> {factoryEdges.length} EDGES</div>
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
        <section className="management-screen power-house-screen">
          <div className="screen-heading"><div><small className="eyebrow">FACTORY POWER MANAGEMENT</small><h1>Power House</h1><p>Generate, store, import and export electricity for the entire factory.</p></div><span className="phase-pill">{simulationRunning ? "LIVE DISPATCH" : "DISPATCH STANDBY"}</span></div>
          <section className="power-equipment-panel">
            <div className="power-equipment-heading"><div><small className="eyebrow">POWER INFRASTRUCTURE</small><h2>Build equipment</h2><p>Install generators and storage here. They stay out of the Factory production canvas.</p></div><span>{powerNodes.length} INSTALLED</span></div>
            <div className="power-equipment-grid">
              {powerEquipment.map((machine) => (
                <article className="power-equipment-card" key={machine.id}>
                  <div className="power-equipment-card-heading"><strong>{machine.name}</strong><span>₡{machine.buildCost.toLocaleString("en-US")}</span></div>
                  <p>{machine.description}</p>
                  <div className="power-equipment-meta"><span>LEVEL {String(machine.unlockLevel).padStart(2, "0")}</span><span>{machine.id === "solar_panel" ? "2 MW generation" : machine.id === "solar_farm" ? "5 MW generation" : machine.id === "wind_turbine" ? "3 MW generation" : "20 MWh storage"}</span></div>
                  <button className="build-machine-button" onClick={() => buildPowerEquipment(machine.id)}>＋ Install {machine.name}</button>
                </article>
              ))}
            </div>
          </section>
          <div className="metric-grid">
            <Metric label="Renewable generation" value={`${(powerRuntimeState.solarGenerationMw + powerRuntimeState.windGenerationMw).toFixed(1)} MW`} detail={`Solar ${powerRuntimeState.solarGenerationMw.toFixed(1)} · Wind ${powerRuntimeState.windGenerationMw.toFixed(1)} MW`} />
            <Metric label="Factory demand" value={`${powerRuntimeState.totalDemandMw.toFixed(1)} MW`} detail={`${powerRuntimeState.servedDemandMw.toFixed(1)} MW supplied`} />
            <Metric label="Grid import" value={`${powerRuntimeState.gridImportMw.toFixed(1)} MW`} detail={`₡${powerRuntimeState.electricityCost.toFixed(2)} lifetime cost`} />
            <Metric label="Grid export" value={`${powerRuntimeState.gridExportMw.toFixed(1)} MW`} detail={`₡${powerRuntimeState.electricityRevenue.toFixed(2)} lifetime revenue`} />
          </div>
          <div className="power-flow-panel">
            <div className="power-flow-heading"><div><small className="eyebrow">LIVE ELECTRICAL BALANCE</small><h2>{powerRuntimeState.shortageMw > 0.001 ? "Power shortage detected" : "Power network balanced"}</h2></div><span className={powerRuntimeState.shortageMw > 0.001 ? "power-warning" : "power-ok"}>{powerRuntimeState.shortageMw.toFixed(2)} MW SHORTAGE</span></div>
            <div className="power-flow-grid">
              <div><small>GENERATION</small><strong>{powerRuntimeState.totalGenerationMw.toFixed(2)} MW</strong></div>
              <div><small>BATTERY DISCHARGE</small><strong>{powerRuntimeState.batteryDischargeMw.toFixed(2)} MW</strong></div>
              <div><small>BATTERY CHARGE</small><strong>{powerRuntimeState.batteryChargeMw.toFixed(2)} MW</strong></div>
              <div><small>GRID IMPORT</small><strong>{powerRuntimeState.gridImportMw.toFixed(2)} MW</strong></div>
            </div>
          </div>
          <div className="economy-overview-panel">
            <div className="economy-account-heading"><div><small className="eyebrow">FACTORY TREASURY</small><h2>Electricity account</h2></div><strong>₡{formatCreditBalance(economyState.balanceMilliCredits)}</strong></div>
            <div className="economy-account-metrics">
              <div><small>LIFETIME ELECTRICITY COST</small><strong>₡{formatCreditBalance(economyState.lifetimeElectricityExpenseMilliCredits)}</strong></div>
              <div><small>LIFETIME EXPORT INCOME</small><strong>₡{formatCreditBalance(economyState.lifetimeElectricityIncomeMilliCredits)}</strong></div>
              <div><small>AVAILABLE FOR IMPORT</small><strong>₡{formatCreditBalance(Math.round(availableImportCredits(economyState) * 1000))}</strong></div>
            </div>
            <div className="electricity-ledger">
              <div className="ledger-heading"><h3>Recent electricity transactions</h3><span>{economyState.ledger.filter((entry) => entry.category === "electricity-import" || entry.category === "electricity-export").length} entries</span></div>
              {economyState.ledger.filter((entry) => entry.category === "electricity-import" || entry.category === "electricity-export").length ? economyState.ledger.filter((entry) => entry.category === "electricity-import" || entry.category === "electricity-export").slice(0, 6).map((entry) => (
                <div className="ledger-row" key={entry.id}>
                  <div><strong>{entry.category === "electricity-import" ? "Grid electricity imported" : "Electricity exported"}</strong><small>{entry.energyMwh.toFixed(6)} MWh · ₡{entry.unitPriceCreditsPerMwh}/MWh</small></div>
                  <strong className={entry.amountMilliCredits < 0 ? "ledger-expense" : "ledger-income"}>{entry.amountMilliCredits < 0 ? "−" : "+"}₡{formatCreditBalance(Math.abs(entry.amountMilliCredits))}</strong>
                </div>
              )) : <p className="ledger-empty">No electricity transactions yet. Enable grid import or export and run the factory simulation to record settlements.</p>}
            </div>
          </div>
          <div className="power-management-grid">
            <section className="power-control-card">
              <div className="power-card-heading"><div><small className="eyebrow">UTILITY CONNECTION</small><h2>External grid</h2></div><span>GRID</span></div>
              <p>Buy electricity when local generation and battery reserves cannot cover demand. Sell unused renewable surplus when export is enabled.</p>
              <div className="power-setting-row"><div><strong>Import electricity</strong><small>Limit {powerSettings.importLimitMw} MW · ₡{powerSettings.importPricePerMwh}/MWh</small></div><button className={powerSettings.gridImportEnabled ? "power-toggle active" : "power-toggle"} onClick={() => setPowerSettings((value) => ({ ...value, gridImportEnabled: !value.gridImportEnabled }))}>{powerSettings.gridImportEnabled ? "ON" : "OFF"}</button></div>
              <div className="power-setting-row"><div><strong>Export surplus</strong><small>Limit {powerSettings.exportLimitMw} MW · ₡{powerSettings.exportPricePerMwh}/MWh</small></div><button className={powerSettings.gridExportEnabled ? "power-toggle active" : "power-toggle"} onClick={() => setPowerSettings((value) => ({ ...value, gridExportEnabled: !value.gridExportEnabled }))}>{powerSettings.gridExportEnabled ? "ON" : "OFF"}</button></div>
            </section>
            <section className="power-control-card">
              <div className="power-card-heading"><div><small className="eyebrow">ENERGY STORAGE</small><h2>Battery system</h2></div><span>{powerNodes.filter(({node}) => node.machineId === "battery_bank").length} BANKS</span></div>
              <p>Batteries absorb renewable surplus and discharge when production demand rises. A reserve protects stored energy.</p>
              <div className="power-setting-row"><div><strong>Reserve level</strong><small>{powerSettings.batteryReservePercent}% minimum charge</small></div><div className="power-stepper"><button onClick={() => setPowerSettings((value) => ({ ...value, batteryReservePercent: Math.max(0, value.batteryReservePercent - 5) }))} aria-label="Lower battery reserve">−</button><button onClick={() => setPowerSettings((value) => ({ ...value, batteryReservePercent: Math.min(100, value.batteryReservePercent + 5) }))} aria-label="Raise battery reserve">＋</button></div></div>
              {powerNodes.filter(({node}) => node.machineId === "battery_bank").map(({node}) => <div className="battery-level" key={node.id}><div><strong>{node.id}</strong><span>{(powerRuntimeState.batteryEnergyMwh[node.id] ?? 0).toFixed(2)} / 20 MWh</span></div><div className="battery-track"><i style={{ width: `${Math.min(100, (powerRuntimeState.batteryEnergyMwh[node.id] ?? 0) / 20 * 100)}%` }} /></div></div>)}
              {!powerNodes.some(({node}) => node.machineId === "battery_bank") && <p className="power-empty">Build a Battery Bank in the machine library to store surplus energy.</p>}
            </section>
          </div>
          <div className="shared-node-list"><h2>Installed power infrastructure</h2>{powerNodes.length ? powerNodes.map(({ node, machine }) => <div key={node.id}>{machine?.name}<span>{node.id} · {node.enabled ? "Enabled" : "Paused"}</span></div>) : <p>Build a Solar Array from the machine library to start generating electricity.</p>}</div>
        </section>
      ) : screen === "market" ? (
        <section className="management-screen market-screen">
          <div className="screen-heading"><div><small className="eyebrow">COMMODITIES EXCHANGE</small><h1>Industrial Market</h1><p>Buy production inputs, sell surplus materials and manage warehouse deliveries.</p></div><span className="phase-pill">LIVE PRICING</span></div>
          <div className="market-summary-grid">
            <article className="market-summary-card"><small>FACTORY BALANCE</small><strong>₡{formatCreditBalance(economyState.balanceMilliCredits)}</strong><span>Available credits</span></article>
            <article className="market-summary-card"><small>WAREHOUSE ITEMS</small><strong>{Object.values(economyState.warehouseInventory).reduce((sum, amount) => sum + amount, 0).toFixed(2)}</strong><span>Units in central storage</span></article>
            <article className="market-summary-card"><small>MARKET TRADES</small><strong>{economyState.ledger.filter((entry) => entry.category === "market-purchase" || entry.category === "market-sale").length}</strong><span>Completed purchases and sales</span></article>
          </div>
          <div className="market-workbench">
            <section className="market-trade-card">
              <div className="power-card-heading"><div><small className="eyebrow">TRADE DESK</small><h2>Buy & sell resources</h2></div><span>₡ CREDITS</span></div>
              <label className="market-field"><span>Resource</span><select value={marketResourceId} onChange={(event) => { setMarketResourceId(event.target.value); setMarketNotice(null); }} aria-label="Market resource">
                {resources.filter((resource) => resource.canBuy || resource.canSell).map((resource) => <option key={resource.id} value={resource.id}>{resource.name}</option>)}
              </select></label>
              <div className="market-price-strip"><div><small>BUY PRICE / UNIT</small><strong>₡{marketBuyUnitPrice.toFixed(2)}</strong></div><div><small>SELL PRICE / UNIT</small><strong>₡{marketSellUnitPrice.toFixed(2)}</strong></div><div><small>PRICE INDEX</small><strong>{((economyState.marketPriceIndex[marketResourceId] ?? 10000) / 100).toFixed(1)}%</strong></div></div>
              <label className="market-field"><span>Quantity</span><input aria-label="Market quantity" type="number" min="0.01" max="1000000" step="0.01" value={marketQuantity} onChange={(event) => setMarketQuantity(event.target.value)} /></label>
              <div className="market-preview"><span>Estimated buy cost</span><strong>₡{formatCreditBalance(marketBuyPreviewMilli)}</strong></div><div className="market-preview"><span>Estimated sale proceeds</span><strong>₡{formatCreditBalance(marketSellPreviewMilli)}</strong></div>
              <div className="market-trade-actions">
                <button className="market-buy-button" disabled={!marketResource.canBuy || !Number.isFinite(marketAmount) || marketAmount <= 0} onClick={performMarketBuy}>Buy into warehouse</button>
                <button className="market-sell-button" disabled={!marketResource.canSell || !Number.isFinite(marketAmount) || marketAmount <= 0 || marketAmount > sellableForSource + 1e-9} onClick={performMarketSell}>Sell selected stock</button>
              </div>
              <label className="market-field"><span>Sell from</span><select aria-label="Sell stock source" value={marketSource} onChange={(event) => setMarketSource(event.target.value)}>
                <option value="warehouse">Central warehouse ({(economyState.warehouseInventory[marketResourceId] ?? 0).toFixed(2)})</option>
                {machineStock.map((node) => <option key={node.id} value={node.id}>{machines.find((item) => item.id === node.machineId)?.name ?? node.machineId} · {node.id}</option>)}
              </select></label>
              <div className="market-stock-note">Sellable from selected source: <strong>{sellableForSource.toFixed(2)}</strong> units. Recipe-ready input sets are protected.</div>
              {marketNotice && <p className={marketNotice.kind === "success" ? "market-notice success" : "market-notice error"} role="status">{marketNotice.message}</p>}
            </section>
            <section className="market-trade-card">
              <div className="power-card-heading"><div><small className="eyebrow">WAREHOUSE LOGISTICS</small><h2>Deliver to production</h2></div><span>{Object.keys(economyState.warehouseInventory).length} RESOURCES</span></div>
              <p className="market-help">Purchased materials wait here until you deliver them to a machine. Only machines with a matching input port can receive a resource.</p>
              <label className="market-field"><span>Destination machine</span><select aria-label="Destination machine" value={marketTargetNode} onChange={(event) => setMarketTargetNode(event.target.value)}>
                <option value="">Choose a machine</option>
                {graph.nodes.map((node) => <option key={node.id} value={node.id}>{machines.find((item) => item.id === node.machineId)?.name ?? node.machineId} · {node.id}</option>)}
              </select></label>
              <div className="market-warehouse-list">
                {Object.entries(economyState.warehouseInventory).filter(([, amount]) => amount > 1e-9).length ? Object.entries(economyState.warehouseInventory).filter(([, amount]) => amount > 1e-9).map(([resourceId, amount]) => <div className="market-warehouse-row" key={resourceId}><div><strong>{resources.find((item) => item.id === resourceId)?.name ?? resourceId}</strong><small>{resourceId}</small></div><strong>{amount.toFixed(2)}</strong></div>) : <p className="market-empty">Your central warehouse is empty. Buy materials to stock it.</p>}
              </div>
              <button className="market-deliver-button" disabled={!marketTargetNode || !Number.isFinite(marketAmount) || marketAmount <= 0 || marketAmount > (economyState.warehouseInventory[marketResourceId] ?? 0) + 1e-9} onClick={performWarehouseDelivery}>Deliver {marketResource.name} to selected machine</button>
            </section>
          </div>
          <section className="market-catalogue">
            <div className="ledger-heading"><h2>Market catalogue</h2><span>{resources.filter((resource) => resource.canBuy || resource.canSell).length} tradable resources</span></div>
            <div className="market-catalogue-grid">
              {resources.filter((resource) => resource.canBuy || resource.canSell).map((resource) => <button className={marketResourceId === resource.id ? "market-item selected" : "market-item"} key={resource.id} onClick={() => { setMarketResourceId(resource.id); setMarketNotice(null); }}><span><strong>{resource.name}</strong><small>{resource.category} · {resource.canBuy ? "BUY" : "NO BUY"} / {resource.canSell ? "SELL" : "NO SELL"}</small></span><b>₡{getMarketPrice(economyState, resource.id).toFixed(2)}</b></button>)}
            </div>
          </section>
          <section className="market-auto-panel">
            <div className="market-auto-heading">
              <div><small className="eyebrow">FACTORY AUTOPILOT</small><h2>Automatic selling</h2><p>Sell surplus stock while keeping your configured reserve and protected production inputs.</p></div>
              <button className={economyState.autoSellEnabled ? "market-auto-toggle enabled" : "market-auto-toggle"} aria-label={economyState.autoSellEnabled ? "Pause automatic selling" : "Enable automatic selling"} onClick={toggleAutomaticSelling}>{economyState.autoSellEnabled ? "AUTOPILOT ON" : "AUTOPILOT OFF"}</button>
            </div>
            <div className="market-auto-list">
              {resources.filter((resource) => resource.canSell).map((resource) => {
                const policy = economyState.autoSellPolicies[resource.id] ?? { enabled: false, reserveQuantity: 0, minimumPrice: 0 };
                const stock = (economyState.warehouseInventory[resource.id] ?? 0) + graph.nodes.reduce((sum, node) => sum + (simulation.inventory[node.id]?.[resource.id] ?? 0), 0);
                return <div className="market-auto-row" key={resource.id}>
                  <div className="market-auto-resource">
                    <label><input type="checkbox" aria-label={`Auto sell ${resource.name}`} checked={policy.enabled} onChange={(event) => updateAutoSellPolicy(resource.id, { enabled: event.target.checked })} /><strong>{resource.name}</strong></label>
                    <small>{stock.toFixed(2)} units available · quote ₡{getMarketSellPrice(economyState, resource.id).toFixed(2)}</small>
                  </div>
                  <label className="market-auto-input"><span>Keep reserve</span><input type="number" min="0" max="1000000" step="0.01" aria-label={`Reserve ${resource.name}`} value={policy.reserveQuantity} onChange={(event) => updateAutoSellPolicy(resource.id, { reserveQuantity: Number(event.target.value) })} /></label>
                  <label className="market-auto-input"><span>Price floor / unit</span><input type="number" min="0" max="1000000" step="0.01" aria-label={`Minimum price ${resource.name}`} value={policy.minimumPrice} onChange={(event) => updateAutoSellPolicy(resource.id, { minimumPrice: Number(event.target.value) })} /></label>
                </div>;
              })}
            </div>
            <p className="market-help">Automatic sales run with the factory simulation. Machine recipe inputs remain protected. A zero price floor accepts any market quote.</p>
          </section>
          <section className="market-catalogue">
            <div className="ledger-heading"><h2>Recent market transactions</h2><span>{economyState.ledger.filter((entry) => entry.category === "market-purchase" || entry.category === "market-sale").length} trades</span></div>
            {economyState.ledger.filter((entry) => entry.category === "market-purchase" || entry.category === "market-sale").slice(0, 8).map((entry) => <div className="ledger-row" key={entry.id}><div><strong>{entry.description}</strong><small>{entry.quantity?.toFixed(2)} units · ₡{entry.unitPriceCreditsPerMwh.toFixed(2)} per unit</small></div><strong className={entry.amountMilliCredits < 0 ? "ledger-expense" : "ledger-income"}>{entry.amountMilliCredits < 0 ? "−" : "+"}₡{formatCreditBalance(Math.abs(entry.amountMilliCredits))}</strong></div>)}
            {!economyState.ledger.some((entry) => entry.category === "market-purchase" || entry.category === "market-sale") && <p className="market-empty">No market trades yet.</p>}
          </section>
        </section>
      ) : (
        <section className="management-screen">
          <div className="screen-heading"><div><small className="eyebrow">SITE HEADQUARTERS</small><h1>Factory Management</h1><p>Review your industrial site, network footprint and operating performance.</p></div><span className="phase-pill">SHARED GRAPH</span></div>
          <div className="metric-grid">
            <Metric label="Cash balance" value={`₡${formatCreditBalance(economyState.balanceMilliCredits)}`} detail="Available factory credits" />
            <Metric label="Installed machines" value={String(graph.nodes.length)} detail="Machine nodes on this site" />
            <Metric label="Connections" value={String(graph.edges.length)} detail="Typed resource links" />
            <Metric label="Lifetime net cash flow" value={`₡${formatCreditBalance(economyState.lifetimeIncomeMilliCredits - economyState.lifetimeExpenseMilliCredits)}`} detail="All settled income minus expenses" />
          </div>
          <div className="feature-panel"><span className="feature-icon">⌂</span><div><h2>Factory network overview</h2><p>Factory Workspace, Power House, Industrial Market and Factory Management share one factory state. Resource purchases, sales and electricity trades settle against the same treasury and transaction ledger.</p></div></div>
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
