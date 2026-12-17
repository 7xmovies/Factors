import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, WheelEvent } from "react";
import type { GraphNode } from "./graph/types";
import type { MachineDefinition } from "./content/types";
import type { PowerRuntimeState } from "./power/types";
import {
  autoWirePowerNetwork,
  connectPowerNodes,
  disconnectPowerConnection,
  getPowerConnections,
  getPowerNetworkStatus,
  getPowerNodePositions,
  movePowerVirtualNode,
  subscribePowerNetwork,
  type PowerConnection,
  type PowerNodePosition
} from "./power/network";

interface PowerEquipmentNode {
  node: GraphNode;
  machine: MachineDefinition | undefined;
}

interface PowerWorkspaceProps {
  nodes: PowerEquipmentNode[];
  equipment: MachineDefinition[];
  powerRuntimeState: PowerRuntimeState;
  simulationRunning: boolean;
  onInstall: (machineId: string) => void;
  onToggle: (nodeId: string) => void;
  onMoveNode: (nodeId: string, position: { x: number; y: number }) => void;
  onDelete: (nodeId: string) => void;
}

interface PowerWireDrag {
  nodeId: string;
  direction: "input" | "output";
  startClientX: number;
  startClientY: number;
  currentX: number;
  currentY: number;
  hoveredTarget: { nodeId: string; direction: "input" | "output" } | null;
}

const VIRTUAL_NODES = [
  { id: "grid-import", title: "Grid Import", subtitle: "Utility supply", kind: "utility", icon: "⇣", hasInput: false, hasOutput: true },
  { id: "power-bus", title: "Power Bus", subtitle: "Electrical distribution", kind: "bus", icon: "ϟ", hasInput: true, hasOutput: true },
  { id: "factory-grid", title: "Factory Grid", subtitle: "Factory consumers", kind: "factory", icon: "▦", hasInput: true, hasOutput: false },
  { id: "grid-export", title: "Grid Export", subtitle: "Sell surplus", kind: "utility", icon: "⇡", hasInput: true, hasOutput: false }
] as const;

const POWER_NODE_WIDTH = 224;

function capacityMwFor(machineId: string): number {
  if (machineId === "solar_panel") return 2;
  if (machineId === "solar_farm") return 5;
  if (machineId === "wind_turbine") return 3;
  return 0;
}

export default function PowerWorkspace({
  nodes,
  equipment,
  powerRuntimeState,
  simulationRunning,
  onInstall,
  onToggle,
  onMoveNode,
  onDelete
}: PowerWorkspaceProps) {
  const [source, setSource] = useState<string | null>(null);
  const [connections, setConnections] = useState<PowerConnection[]>(getPowerConnections);
  const [virtualPositions, setVirtualPositions] = useState<Record<string, PowerNodePosition>>(getPowerNodePositions);
  const [wireDrag, setWireDrag] = useState<PowerWireDrag | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 24, y: 24 });

  const worldRef = useRef<HTMLDivElement | null>(null);
  const portRefs = useRef(new Map<string, HTMLButtonElement>());
  const panRef = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number } | null>(null);
  const dragRef = useRef<{ kind: "virtual" | "equipment"; id: string; pointerId: number; startX: number; startY: number; nodeX: number; nodeY: number } | null>(null);

  useEffect(() => subscribePowerNetwork(() => {
    setConnections(getPowerConnections());
    setVirtualPositions(getPowerNodePositions());
  }), []);

  const status = useMemo(() => getPowerNetworkStatus(nodes.map(({ node }) => node.id)), [nodes, connections]);
  const connectedSet = useMemo(() => new Set(status.connectedEquipmentIds), [status.connectedEquipmentIds]);

  const totals = useMemo(() => {
    let installedGenerationMw = 0;
    let enabledGenerationMw = 0;
    let batteryBanks = 0;
    let storedMwh = 0;
    for (const { node } of nodes) {
      const cap = capacityMwFor(node.machineId);
      installedGenerationMw += cap;
      if (node.enabled) enabledGenerationMw += cap;
      if (node.machineId === "battery_bank") {
        batteryBanks += 1;
        storedMwh += powerRuntimeState.batteryEnergyMwh[node.id] ?? 0;
      }
    }
    return {
      installedGenerationMw,
      enabledGenerationMw,
      batteryBanks,
      batteryCapacityMwh: batteryBanks * 20,
      storedMwh
    };
  }, [nodes, powerRuntimeState.batteryEnergyMwh]);

  const nameFor = (id: string) =>
    nodes.find(({ node }) => node.id === id)?.machine?.name
    ?? VIRTUAL_NODES.find((node) => node.id === id)?.title
    ?? id;

  const nodeConnectionCount = (id: string) => connections.filter((edge) => edge.from === id || edge.to === id).length;

  const getNodePosition = (id: string): { x: number; y: number } => {
    if (virtualPositions[id]) return virtualPositions[id];
    const eq = nodes.find(({ node }) => node.id === id)?.node;
    if (eq) return { x: eq.x, y: eq.y };
    return { x: 40, y: 40 };
  };

  const setPortRef = (nodeId: string, direction: "input" | "output") => (el: HTMLButtonElement | null) => {
    const key = `${nodeId}:${direction}`;
    if (el) portRefs.current.set(key, el);
    else portRefs.current.delete(key);
  };

  const getPortWorldPos = (nodeId: string, direction: "input" | "output"): { x: number; y: number } => {
    const pos = getNodePosition(nodeId);
    const portEl = portRefs.current.get(`${nodeId}:${direction}`);
    if (portEl && portEl.offsetHeight > 0) {
      let offsetY = 0;
      let cursor: HTMLElement | null = portEl;
      while (cursor && !cursor.classList.contains("power-canvas-node")) {
        offsetY += cursor.offsetTop;
        cursor = cursor.offsetParent as HTMLElement | null;
      }
      return {
        x: direction === "output" ? pos.x + POWER_NODE_WIDTH : pos.x,
        y: pos.y + offsetY + portEl.offsetHeight / 2
      };
    }
    return {
      x: direction === "output" ? pos.x + POWER_NODE_WIDTH : pos.x,
      y: pos.y + (direction === "input" ? 96 : 132)
    };
  };

  const connectTarget = (target: string) => {
    if (!source || source === target) return;
    connectPowerNodes(source, target);
    setConnections(getPowerConnections());
    setSource(null);
  };

  const handlePortPointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
    nodeId: string,
    direction: "input" | "output"
  ) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const pos = getPortWorldPos(nodeId, direction);
    setWireDrag({
      nodeId,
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
      let hoveredTarget: { nodeId: string; direction: "input" | "output" } | null = null;
      const elements = document.elementsFromPoint(event.clientX, event.clientY);
      for (const el of elements) {
        const portBtn = el.closest<HTMLElement>("[data-power-node][data-power-dir]");
        if (!portBtn) continue;
        const targetNodeId = portBtn.dataset.powerNode!;
        const targetDir = portBtn.dataset.powerDir as "input" | "output";
        if (targetNodeId !== wireDrag.nodeId && targetDir !== wireDrag.direction) {
          hoveredTarget = { nodeId: targetNodeId, direction: targetDir };
          const snap = getPortWorldPos(targetNodeId, targetDir);
          worldX = snap.x;
          worldY = snap.y;
        }
        break;
      }
      setWireDrag((prev) => (prev ? { ...prev, currentX: worldX, currentY: worldY, hoveredTarget } : null));
    };

    const onUp = (event: PointerEvent) => {
      const dist = Math.hypot(event.clientX - wireDrag.startClientX, event.clientY - wireDrag.startClientY);
      const dragSource = wireDrag;
      setWireDrag(null);
      if (dist < 6) return;
      if (dragSource.hoveredTarget) {
        const fromId = dragSource.direction === "output" ? dragSource.nodeId : dragSource.hoveredTarget.nodeId;
        const toId = dragSource.direction === "output" ? dragSource.hoveredTarget.nodeId : dragSource.nodeId;
        connectPowerNodes(fromId, toId);
        setConnections(getPowerConnections());
        setSource(null);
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

  const startNodeDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    kind: "virtual" | "equipment",
    id: string,
    x: number,
    y: number
  ) => {
    if ((event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind, id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, nodeX: x, nodeY: y };
  };

  const moveNodeDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const nextX = drag.nodeX + (event.clientX - drag.startX) / zoom;
    const nextY = drag.nodeY + (event.clientY - drag.startY) / zoom;
    if (drag.kind === "virtual") movePowerVirtualNode(drag.id, nextX, nextY);
    else onMoveNode(drag.id, { x: nextX, y: nextY });
  };

  const endNodeDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const handleCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(".power-network-node") || (event.target as HTMLElement).closest(".edge-chip")) return;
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
    setZoom((current) => Math.min(1.5, Math.max(0.5, current * (event.deltaY < 0 ? 1.08 : 0.92))));
  };

  const renderCablePath = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = Math.max(52, Math.abs(x2 - x1) * 0.45);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  const isVirtualActive = (id: string) => {
    if (id === "factory-grid") return status.busConnected || status.connectedEquipmentIds.length > 0;
    if (id === "power-bus") return status.busConnected;
    if (id === "grid-import") return status.gridImportConnected;
    if (id === "grid-export") return status.gridExportConnected;
    return false;
  };

  return (
    <section className="power-network-section">
      <div className="power-equipment-heading">
        <div>
          <small className="eyebrow">ELECTRICAL NETWORK GRAPH</small>
          <h2>Power network</h2>
          <p>Drag nodes across the canvas and drag cables from Output ports to Input ports to connect generators, batteries, Power Bus, and Factory Grid.</p>
        </div>
        <span>{nodes.length} EQUIPMENT NODES</span>
      </div>

      <div className="power-network-toolbar">
        <span>
          {wireDrag
            ? "Drag onto a highlighted compatible port and release to wire."
            : source
              ? `OUTPUT SELECTED (${nameFor(source)}) · Choose an input port`
              : "Drag between Output and Input ports (or click) to wire electrical cables."}
        </span>
        {source && <button onClick={() => setSource(null)}>Cancel connection</button>}
        <div className="power-toolbar-right">
          <div className="zoom-controls" aria-label="Power canvas zoom controls">
            <button onClick={() => setZoom((v) => Math.max(0.5, Number((v - 0.1).toFixed(2))))} aria-label="Power zoom out">−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom((v) => Math.min(1.5, Number((v + 0.1).toFixed(2))))} aria-label="Power zoom in">＋</button>
            <button onClick={() => { setZoom(1); setPan({ x: 24, y: 24 }); }} aria-label="Reset power view">Reset</button>
          </div>
          <button
            className="primary-button"
            onClick={() => autoWirePowerNetwork(nodes.map(({ node }) => ({ id: node.id, machineId: node.machineId })))}
          >
            Auto-wire grid
          </button>
          <span className="power-network-status">{status.connectedEquipmentIds.length} / {nodes.length} CONNECTED</span>
        </div>
      </div>

      <div className="factory-totals-bar power-totals-bar" aria-label="Power House totals">
        <span><strong>{totals.installedGenerationMw.toFixed(1)} MW</strong> installed capacity ({totals.enabledGenerationMw.toFixed(1)} MW online)</span>
        <span aria-hidden="true">·</span>
        <span><strong>{totals.storedMwh.toFixed(2)} / {totals.batteryCapacityMwh.toFixed(0)} MWh</strong> battery storage ({totals.batteryBanks} banks)</span>
        <span aria-hidden="true">·</span>
        <span><strong>{connections.length}</strong> active cables</span>
        <span aria-hidden="true">·</span>
        <span>Bus: <strong>{status.busConnected ? "LINKED" : "DISCONNECTED"}</strong></span>
      </div>

      <div
        className="power-network-canvas power-graph-canvas"
        aria-label="Power House node canvas"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onWheel={handleCanvasWheel}
      >
        <div ref={worldRef} className="graph-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
          <svg className="graph-edges power-edges" aria-hidden="true">
            {connections.map((edge) => {
              const start = getPortWorldPos(edge.from, "output");
              const end = getPortWorldPos(edge.to, "input");
              const energized = connectedSet.has(edge.from) || isVirtualActive(edge.from);
              return (
                <g key={edge.id} className={simulationRunning && energized ? "power-cable-energized" : "power-cable"}>
                  <path d={renderCablePath(start.x, start.y, end.x, end.y)} />
                  <circle cx={start.x} cy={start.y} r={4} className="power-endpoint" />
                  <circle cx={end.x} cy={end.y} r={4} className="power-endpoint" />
                </g>
              );
            })}
            {wireDrag && (() => {
              const start = getPortWorldPos(wireDrag.nodeId, wireDrag.direction);
              const d = wireDrag.direction === "output"
                ? renderCablePath(start.x, start.y, wireDrag.currentX, wireDrag.currentY)
                : renderCablePath(wireDrag.currentX, wireDrag.currentY, start.x, start.y);
              return (
                <g className="wire-preview power-wire-preview">
                  <path d={d} />
                  <circle cx={wireDrag.currentX} cy={wireDrag.currentY} r={5} />
                </g>
              );
            })()}
          </svg>

          {connections.map((edge) => {
            const start = getPortWorldPos(edge.from, "output");
            const end = getPortWorldPos(edge.to, "input");
            const midX = (start.x + end.x) / 2;
            const midY = (start.y + end.y) / 2;
            return (
              <div className="edge-chip power-edge-chip" key={`chip-${edge.id}`} style={{ left: midX, top: midY }}>
                <span>{nameFor(edge.from)} → {nameFor(edge.to)}</span>
                <button
                  type="button"
                  aria-label={`Disconnect cable ${nameFor(edge.from)} to ${nameFor(edge.to)}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    disconnectPowerConnection(edge.id);
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}

          {VIRTUAL_NODES.map((virtual) => {
            const pos = virtualPositions[virtual.id] ?? { x: 40, y: 40 };
            const active = isVirtualActive(virtual.id);
            const canAcceptDragInput = wireDrag ? wireDrag.direction === "output" && wireDrag.nodeId !== virtual.id : Boolean(source && source !== virtual.id);
            const isSnapInput = wireDrag?.hoveredTarget?.nodeId === virtual.id && wireDrag.hoveredTarget.direction === "input";
            const isSnapOutput = wireDrag?.hoveredTarget?.nodeId === virtual.id && wireDrag.hoveredTarget.direction === "output";

            return (
              <article
                className={`power-network-node power-canvas-node virtual-node ${virtual.id} ${virtual.kind} ${active ? "network-connected" : ""}`}
                key={virtual.id}
                data-node-id={virtual.id}
                style={{ left: pos.x, top: pos.y }}
              >
                <div
                  className="power-node-drag-handle"
                  onPointerDown={(event) => startNodeDrag(event, "virtual", virtual.id, pos.x, pos.y)}
                  onPointerMove={moveNodeDrag}
                  onPointerUp={endNodeDrag}
                  onPointerCancel={endNodeDrag}
                >
                  <div className="power-network-node-top">
                    <span className="power-node-icon">{virtual.icon}</span>
                    <span className="power-node-kind">{virtual.kind === "bus" ? "DISTRIBUTION" : virtual.kind === "factory" ? "CONSUMER" : "UTILITY"}</span>
                  </div>
                  <strong>{virtual.title}</strong>
                  <small>{virtual.subtitle}</small>
                </div>

                {virtual.hasInput && (
                  <button
                    ref={setPortRef(virtual.id, "input")}
                    data-power-node={virtual.id}
                    data-power-dir="input"
                    className={`power-port input-port ${canAcceptDragInput ? "connect-ready" : ""} ${isSnapInput ? "port-snap-target" : ""}`}
                    aria-label={`Connect input on ${virtual.title}`}
                    onPointerDown={(event) => handlePortPointerDown(event, virtual.id, "input")}
                    onClick={() => connectTarget(virtual.id)}
                  >
                    ＋ INPUT
                  </button>
                )}
                {virtual.hasOutput && (
                  <button
                    ref={setPortRef(virtual.id, "output")}
                    data-power-node={virtual.id}
                    data-power-dir="output"
                    className={`power-port output-port ${source === virtual.id ? "selected" : ""} ${wireDrag?.direction === "input" && wireDrag.nodeId !== virtual.id ? "connect-ready" : ""} ${isSnapOutput ? "port-snap-target" : ""}`}
                    aria-label={`Connect output from ${virtual.title}`}
                    onPointerDown={(event) => handlePortPointerDown(event, virtual.id, "output")}
                    onClick={() => setSource(virtual.id)}
                  >
                    OUTPUT →
                  </button>
                )}
                <span className="power-node-connections">{nodeConnectionCount(virtual.id)} links</span>
              </article>
            );
          })}

          {nodes.map(({ node, machine }) => {
            const isBattery = node.machineId === "battery_bank";
            const outputReady = source === node.id;
            const connected = connectedSet.has(node.id);
            const canAcceptDragInput = wireDrag ? wireDrag.direction === "output" && wireDrag.nodeId !== node.id : Boolean(source && source !== node.id);
            const isSnapInput = wireDrag?.hoveredTarget?.nodeId === node.id && wireDrag.hoveredTarget.direction === "input";
            const isSnapOutput = wireDrag?.hoveredTarget?.nodeId === node.id && wireDrag.hoveredTarget.direction === "output";
            const capMw = capacityMwFor(node.machineId);

            return (
              <article
                className={`power-network-node power-canvas-node equipment-node ${connected ? "network-connected" : ""} ${node.enabled ? "" : "paused"}`}
                key={node.id}
                style={{ left: node.x, top: node.y }}
              >
                <div
                  className="power-node-drag-handle"
                  onPointerDown={(event) => startNodeDrag(event, "equipment", node.id, node.x, node.y)}
                  onPointerMove={moveNodeDrag}
                  onPointerUp={endNodeDrag}
                  onPointerCancel={endNodeDrag}
                >
                  <div className="power-network-node-top">
                    <span className="power-node-icon">{machine?.sector === "power" ? "ϟ" : "⚡"}</span>
                    <span className={node.enabled ? "node-state-on" : "node-state-off"}>{node.enabled ? "ONLINE" : "PAUSED"}</span>
                  </div>
                  <strong>{machine?.name ?? node.machineId}</strong>
                  <small>
                    {node.id} · {isBattery
                      ? `${(powerRuntimeState.batteryEnergyMwh[node.id] ?? 0).toFixed(2)} / 20 MWh`
                      : `${capMw} MW generation`}
                  </small>
                </div>

                <div className="power-node-ports">
                  {isBattery && (
                    <button
                      ref={setPortRef(node.id, "input")}
                      data-power-node={node.id}
                      data-power-dir="input"
                      className={`power-port input-port ${canAcceptDragInput ? "connect-ready" : ""} ${isSnapInput ? "port-snap-target" : ""}`}
                      aria-label={`Connect charge input on ${machine?.name ?? node.machineId}`}
                      onPointerDown={(event) => handlePortPointerDown(event, node.id, "input")}
                      onClick={() => connectTarget(node.id)}
                    >
                      ＋ CHARGE INPUT
                    </button>
                  )}
                  <button
                    ref={setPortRef(node.id, "output")}
                    data-power-node={node.id}
                    data-power-dir="output"
                    className={`power-port output-port ${outputReady ? "selected" : ""} ${wireDrag?.direction === "input" && wireDrag.nodeId !== node.id ? "connect-ready" : ""} ${isSnapOutput ? "port-snap-target" : ""}`}
                    aria-label={`Connect output from ${machine?.name ?? node.machineId}`}
                    onPointerDown={(event) => handlePortPointerDown(event, node.id, "output")}
                    onClick={() => setSource(node.id)}
                  >
                    {isBattery ? "DISCHARGE OUTPUT →" : "GENERATION OUTPUT →"}
                  </button>
                </div>
                <div className="power-node-actions">
                  <span>{nodeConnectionCount(node.id)} links</span>
                  <button onClick={() => onToggle(node.id)}>{node.enabled ? "Pause" : "Resume"}</button>
                  <button onClick={() => onDelete(node.id)} aria-label={`Remove ${machine?.name ?? node.machineId}`}>Remove</button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="power-connection-list">
        <div className="ledger-heading">
          <h3>Connected electrical lines</h3>
          <span>{connections.length} connections</span>
        </div>
        {connections.length ? (
          connections.map((edge) => (
            <div className="power-connection-row" key={edge.id}>
              <span>{nameFor(edge.from)}</span>
              <b>→</b>
              <span>{nameFor(edge.to)}</span>
              <button onClick={() => disconnectPowerConnection(edge.id)}>Disconnect</button>
            </div>
          ))
        ) : (
          <p className="ledger-empty">No electrical connections yet. Drag a cable from a generator output to the Power Bus input, or click Auto-wire grid.</p>
        )}
      </div>

      <div className="power-equipment-panel power-build-panel">
        <div className="power-equipment-heading">
          <div>
            <small className="eyebrow">POWER INFRASTRUCTURE</small>
            <h2>Install equipment</h2>
            <p>Generators and storage are placed directly onto the Power House node canvas.</p>
          </div>
        </div>
        <div className="power-equipment-grid">
          {equipment.map((machine) => (
            <article className="power-equipment-card" key={machine.id}>
              <div className="power-equipment-card-heading">
                <strong>{machine.name}</strong>
                <span>₡{machine.buildCost.toLocaleString("en-US")}</span>
              </div>
              <p>{machine.description}</p>
              <div className="power-equipment-meta">
                <span>LEVEL {String(machine.unlockLevel).padStart(2, "0")}</span>
                <span>{machine.id === "battery_bank" ? "20 MWh storage" : `${capacityMwFor(machine.id)} MW generation`}</span>
              </div>
              <button className="build-machine-button" onClick={() => onInstall(machine.id)}>
                ＋ Install {machine.name}
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
