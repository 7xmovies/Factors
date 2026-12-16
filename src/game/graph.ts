import type { GameNode, NodeConnection } from "./types";

export type ConnectionIssue =
  | "missing-node" | "missing-port" | "wrong-direction" | "self-link"
  | "duplicate" | "incompatible-resource" | "input-already-connected";

const RESOURCE_BY_OUTPUT: Record<string, string[]> = {
  ore: ["iron_ore", "copper_ore", "bauxite", "quartz"],
  fuel: ["coal"], crude: ["crude_oil"], water: ["water"],
  ingot: ["iron_ingot", "copper_ingot", "aluminium", "steel"],
  chemicals: ["chemical_feedstock", "polymer_resin"],
  metal: ["iron_ingot", "copper_ingot", "aluminium", "steel"],
  components: ["chemical_feedstock", "polymer_resin", "silicon", "circuit_board", "electric_motor"],
  product: ["electric_motor", "circuit_board"],
  material: [],
  power: [],
};
const ACCEPTED_BY_INPUT: Record<string, string[]> = {
  ore: ["iron_ore", "copper_ore", "bauxite", "quartz"],
  fuel: ["coal"], crude: ["crude_oil"], water: ["water"],
  metal: ["iron_ingot", "copper_ingot", "aluminium", "steel"],
  components: ["chemical_feedstock", "polymer_resin", "silicon", "circuit_board", "electric_motor"],
  material: [],
};
function possibleResources(node: GameNode, portId: string): string[] {
  if (node.definitionId === "mine") return [String(node.settings.resourceId ?? "iron_ore")];
  return RESOURCE_BY_OUTPUT[portId] ?? [];
}
export function validateConnection(
  nodes: GameNode[], connections: NodeConnection[],
  candidate: Omit<NodeConnection, "id">,
): { valid: true } | { valid: false; issue: ConnectionIssue; message: string } {
  const fail = (issue: ConnectionIssue, message: string) => ({ valid: false as const, issue, message });
  if (candidate.fromNodeId === candidate.toNodeId) return fail("self-link", "A machine cannot connect to itself.");
  const source = nodes.find((node) => node.id === candidate.fromNodeId);
  const target = nodes.find((node) => node.id === candidate.toNodeId);
  if (!source || !target) return fail("missing-node", "One of the selected machines no longer exists.");
  const output = source.outputs.find((port) => port.id === candidate.fromPortId);
  const input = target.inputs.find((port) => port.id === candidate.toPortId);
  if (!output || !input) return fail("missing-port", "The selected port does not exist.");
  if (output.direction !== "output" || input.direction !== "input") return fail("wrong-direction", "Connect an output port to an input port.");
  if (connections.some((edge) => edge.fromNodeId === candidate.fromNodeId && edge.fromPortId === candidate.fromPortId && edge.toNodeId === candidate.toNodeId && edge.toPortId === candidate.toPortId)) return fail("duplicate", "Those ports are already connected.");
  if (connections.some((edge) => edge.toNodeId === candidate.toNodeId && edge.toPortId === candidate.toPortId)) return fail("input-already-connected", "This input already has a connected source.");
  const produced = possibleResources(source, output.id);
  const accepted = input.accepts ?? ACCEPTED_BY_INPUT[input.id] ?? [];
  if (target.definitionId !== "storage" && produced.length && accepted.length && !produced.some((resource) => accepted.includes(resource))) {
    return fail("incompatible-resource", "These ports do not carry compatible resources.");
  }
  if (target.definitionId !== "storage" && produced.length && accepted.length && produced.every((resource) => !accepted.includes(resource))) return fail("incompatible-resource", "These ports do not carry compatible resources.");
  return { valid: true };
}
