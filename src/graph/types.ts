import type { MachinePort } from "../content/types";

export interface GraphNode {
  id: string;
  machineId: string;
  x: number;
  y: number;
  enabled: boolean;
}

export interface GraphEdge {
  id: string;
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
  toPortId: string;
  resourceId: string;
  maxRatePerSecond: number;
}

export interface FactoryGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  nextNodeNumber: number;
}

export type GraphErrorCode =
  | "unknown-machine"
  | "unknown-node"
  | "unknown-port"
  | "wrong-direction"
  | "incompatible-resource"
  | "ambiguous-resource"
  | "self-connection"
  | "duplicate-connection"
  | "port-capacity-exceeded"
  | "invalid-position";

export interface GraphError {
  code: GraphErrorCode;
  message: string;
}

export type GraphResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: GraphError };

export interface PortEndpoint {
  nodeId: string;
  portId: string;
}

export interface MachinePortLookup {
  machineId: string;
  ports: MachinePort[];
}
