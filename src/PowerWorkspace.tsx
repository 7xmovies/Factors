import { useMemo, useState } from "react";
import type { GraphNode } from "./graph/types";
import type { MachineDefinition } from "./content/types";
import { connectPowerNodes, getPowerConnections, getPowerNetworkStatus, subscribePowerNetwork, type PowerConnection } from "./power/network";
import { useEffect } from "react";

interface PowerEquipmentNode {
  node: GraphNode;
  machine: MachineDefinition | undefined;
}

interface PowerWorkspaceProps {
  nodes: PowerEquipmentNode[];
  equipment: MachineDefinition[];
  onInstall: (machineId: string) => void;
  onToggle: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}

const VIRTUAL_NODES = [
  { id: "grid-import", title: "Grid Import", subtitle: "Utility supply", kind: "utility", icon: "⇣" },
  { id: "power-bus", title: "Power Bus", subtitle: "Electrical distribution", kind: "bus", icon: "ϟ" },
  { id: "factory-grid", title: "Factory Grid", subtitle: "Factory consumers", kind: "factory", icon: "▦" },
  { id: "grid-export", title: "Grid Export", subtitle: "Sell surplus", kind: "utility", icon: "⇡" }
] as const;

export default function PowerWorkspace({ nodes, equipment, onInstall, onToggle, onDelete }: PowerWorkspaceProps) {
  const [source, setSource] = useState<string | null>(null);
  const [connections, setConnections] = useState<PowerConnection[]>(getPowerConnections);
  const [, refresh] = useState(0);

  useEffect(() => subscribePowerNetwork(() => {
    setConnections(getPowerConnections());
    refresh((value) => value + 1);
  }), []);

  const status = useMemo(() => getPowerNetworkStatus(nodes.map(({ node }) => node.id)), [nodes, connections]);
  const nameFor = (id: string) => nodes.find(({ node }) => node.id === id)?.machine?.name
    ?? VIRTUAL_NODES.find((node) => node.id === id)?.title ?? id;
  const connectTarget = (target: string) => {
    if (!source || source === target) return;
    connectPowerNodes(source, target);
    setConnections(getPowerConnections());
    setSource(null);
  };
  const nodeConnectionCount = (id: string) => connections.filter((edge) => edge.from === id || edge.to === id).length;

  return (
    <section className="power-network-section">
      <div className="power-equipment-heading">
        <div><small className="eyebrow">ELECTRICAL NETWORK BUILDER</small><h2>Power network</h2>
          <p>Connect generators to the Power Bus, then connect the bus to the Factory Grid. Add batteries and utility links to expand the network.</p></div>
        <span>{nodes.length} EQUIPMENT NODES</span>
      </div>
      <div className="power-network-toolbar">
        <span>{source ? `OUTPUT SELECTED · Choose an input port` : "Select an output port, then choose a compatible input port."}</span>
        {source && <button onClick={() => setSource(null)}>Cancel connection</button>}
        <span className="power-network-status">{status.connectedEquipmentIds.length} / {nodes.length} CONNECTED</span>
      </div>
      <div className="power-network-canvas" aria-label="Power House node canvas">
        <div className="power-network-lanes">
          {VIRTUAL_NODES.map((virtual) => (
            <article className={`power-network-node virtual-node ${virtual.kind}`} key={virtual.id} data-node-id={virtual.id}>
              <div className="power-network-node-top"><span className="power-node-icon">{virtual.icon}</span><span className="power-node-kind">{virtual.kind === "bus" ? "DISTRIBUTION" : virtual.kind === "factory" ? "CONSUMER" : "UTILITY"}</span></div>
              <strong>{virtual.title}</strong><small>{virtual.subtitle}</small>
              {(virtual.id === "power-bus" || virtual.id === "factory-grid" || virtual.id === "grid-export") && <button className={`power-port input-port ${source ? "connect-ready" : ""}`} aria-label={`Connect input on ${virtual.title}`} onClick={() => connectTarget(virtual.id)}>＋ INPUT</button>}
              {(virtual.id === "power-bus" || virtual.id === "grid-import") && <button className="power-port output-port" aria-label={`Connect output from ${virtual.title}`} onClick={() => setSource(virtual.id)}>OUTPUT →</button>}
              <span className="power-node-connections">{nodeConnectionCount(virtual.id)} connections</span>
            </article>
          ))}
        </div>
        <div className="power-equipment-grid power-node-library">
          {nodes.map(({ node, machine }) => {
            const isBattery = node.machineId === "battery_bank";
            const outputReady = source === node.id;
            return (
              <article className={`power-network-node equipment-node ${status.connectedEquipmentIds.includes(node.id) ? "network-connected" : ""}`} key={node.id}>
                <div className="power-network-node-top"><span className="power-node-icon">{machine?.sector === "power" ? "ϟ" : "⚡"}</span><span className={node.enabled ? "node-state-on" : "node-state-off"}>{node.enabled ? "ONLINE" : "PAUSED"}</span></div>
                <strong>{machine?.name ?? node.machineId}</strong>
                <small>{node.id} · {node.machineId === "solar_panel" ? "2 MW generation" : node.machineId === "solar_farm" ? "5 MW generation" : node.machineId === "wind_turbine" ? "3 MW generation" : "20 MWh storage"}</small>
                <div className="power-node-ports">
                  {isBattery && <button className={`power-port input-port ${source ? "connect-ready" : ""}`} aria-label={`Connect charge input on ${machine?.name ?? node.machineId}`} onClick={() => connectTarget(node.id)}>＋ CHARGE INPUT</button>}
                  <button className={`power-port output-port ${outputReady ? "selected" : ""}`} aria-label={`Connect output from ${machine?.name ?? node.machineId}`} onClick={() => setSource(node.id)}>{isBattery ? "DISCHARGE OUTPUT →" : "GENERATION OUTPUT →"}</button>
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
        {!nodes.length && <p className="power-empty">Install your first generator below, then connect its output to the Power Bus.</p>}
      </div>
      <div className="power-connection-list">
        <div className="ledger-heading"><h3>Connected electrical lines</h3><span>{connections.length} connections</span></div>
        {connections.length ? connections.map((edge) => <div className="power-connection-row" key={edge.id}>
          <span>{nameFor(edge.from)}</span><b>→</b><span>{nameFor(edge.to)}</span><button onClick={() => { connectPowerNodes(edge.from, edge.to); }}>Disconnect</button>
        </div>) : <p className="ledger-empty">No electrical connections yet. Connect a generator output to the Power Bus input.</p>}
      </div>
      <div className="power-equipment-panel power-build-panel">
        <div className="power-equipment-heading"><div><small className="eyebrow">POWER INFRASTRUCTURE</small><h2>Install equipment</h2><p>Generators and storage are installed here, never on the Factory production canvas.</p></div></div>
        <div className="power-equipment-grid">
          {equipment.map((machine) => (
            <article className="power-equipment-card" key={machine.id}>
              <div className="power-equipment-card-heading"><strong>{machine.name}</strong><span>₡{machine.buildCost.toLocaleString("en-US")}</span></div>
              <p>{machine.description}</p>
              <div className="power-equipment-meta"><span>LEVEL {String(machine.unlockLevel).padStart(2, "0")}</span><span>{machine.id === "solar_panel" ? "2 MW generation" : machine.id === "solar_farm" ? "5 MW generation" : machine.id === "wind_turbine" ? "3 MW generation" : "20 MWh storage"}</span></div>
              <button className="build-machine-button" onClick={() => onInstall(machine.id)}>＋ Install {machine.name}</button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
