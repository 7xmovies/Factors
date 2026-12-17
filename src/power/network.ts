export interface PowerConnection {
  id: string;
  from: string;
  to: string;
}

type Listener = () => void;
let connections: PowerConnection[] = [];
const listeners = new Set<Listener>();

function notify() { listeners.forEach((listener) => listener()); }

export function getPowerConnections(): PowerConnection[] {
  return connections;
}

export function subscribePowerNetwork(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function connectPowerNodes(from: string, to: string): void {
  const existing = connections.findIndex((edge) => edge.from === from && edge.to === to);
  if (existing >= 0) connections = connections.filter((_, index) => index !== existing);
  else connections = [...connections, { id: `power-link-${Date.now()}-${connections.length}`, from, to }];
  notify();
}

export function removePowerNodeConnections(nodeId: string): void {
  const next = connections.filter((edge) => edge.from !== nodeId && edge.to !== nodeId);
  if (next.length !== connections.length) { connections = next; notify(); }
}

export function getPowerNetworkStatus(equipmentNodeIds: string[]) {
  const adjacency = new Map<string, Set<string>>();
  for (const edge of connections) {
    if (!adjacency.has(edge.from)) adjacency.set(edge.from, new Set());
    if (!adjacency.has(edge.to)) adjacency.set(edge.to, new Set());
    adjacency.get(edge.from)!.add(edge.to);
    adjacency.get(edge.to)!.add(edge.from);
  }
  const visited = new Set<string>();
  const queue = ["factory-grid"];
  while (queue.length) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const next of adjacency.get(current) ?? []) if (!visited.has(next)) queue.push(next);
  }
  return {
    connectedEquipmentIds: equipmentNodeIds.filter((id) => visited.has(id)),
    gridImportConnected: visited.has("grid-import"),
    gridExportConnected: visited.has("grid-export"),
    busConnected: visited.has("power-bus")
  };
}

export function resetPowerNetwork(): void {
  connections = [];
  notify();
}
