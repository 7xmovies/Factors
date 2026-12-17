export type NodeStatus = "running" | "idle" | "blocked" | "disabled";
export type PortDirection = "input" | "output";
export type ResourceAmount = { resourceId: string; amount: number };

export interface NodePort {
  id: string;
  direction: PortDirection;
  accepts?: string[];
  maxRate?: number;
}

export interface GameNode {
  id: string;
  definitionId: string;
  x: number;
  y: number;
  level: number;
  status: NodeStatus;
  inputs: NodePort[];
  outputs: NodePort[];
  settings: Record<string, string | number | boolean>;
}

export interface NodeConnection {
  id: string;
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
  toPortId: string;
  resourceId?: string;
  capacityMW?: number;
}

export interface FactoryNetwork {
  id: string;
  name: string;
  nodes: GameNode[];
  connections: NodeConnection[];
}

export interface InventoryEntry {
  resourceId: string;
  amount: number;
  capacity: number;
}

export interface PlayerState {
  credits: number;
  experience: number;
  researchPoints: number;
}
