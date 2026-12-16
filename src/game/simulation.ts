import type { NodeConnection } from "./types";

export type MachineKind = "mine" | "smelter" | "refinery" | "storage" | "generator" | "assembler";
export interface RuntimeNode {
  id: string;
  kind: MachineKind;
  enabled: boolean;
  settings: Record<string, string | number | boolean>;
  inventory: Record<string, number>;
  progress: number;
  status: "running" | "idle" | "blocked" | "disabled";
  produced: number;
  consumed: number;
}
export interface SimulationState {
  tick: number;
  nodes: RuntimeNode[];
  totalProduced: number;
  totalTransferred: number;
  powerGenerated: number;
}
const BUFFER_CAPACITY = 100;
const RECIPES: Partial<Record<MachineKind, { inputs: Record<string, number>; output: string; amount: number; duration: number }>> = {
  smelter: { inputs: { iron_ore: 3, coal: 1 }, output: "iron_ingot", amount: 2, duration: 5 },
  refinery: { inputs: { crude_oil: 2, water: 1 }, output: "chemical_feedstock", amount: 2, duration: 5 },
  assembler: { inputs: { iron_ingot: 1, chemical_feedstock: 1 }, output: "electric_motor", amount: 1, duration: 8 },
};
const INPUT_ACCEPTS: Record<string, string[]> = {
  ore: ["iron_ore"], fuel: ["coal"], crude: ["crude_oil"], water: ["water"],
  metal: ["iron_ingot"], components: ["chemical_feedstock"],
};
const total = (inventory: Record<string, number>) => Object.values(inventory).reduce((sum, amount) => sum + amount, 0);
export function createSimulationState(nodes: { id: string; kind: MachineKind; settings: Record<string, string | number | boolean> }[]): SimulationState {
  return { tick: 0, nodes: nodes.map((node) => ({ id: node.id, kind: node.kind, enabled: true, settings: { ...node.settings }, inventory: {}, progress: 0, status: "idle", produced: 0, consumed: 0 })), totalProduced: 0, totalTransferred: 0, powerGenerated: 0 };
}
export function syncSimulationNodes(state: SimulationState, nodes: { id: string; kind: MachineKind; settings: Record<string, string | number | boolean> }[]): SimulationState {
  const previous = new Map(state.nodes.map((node) => [node.id, node]));
  return { ...state, nodes: nodes.map((node) => {
    const old = previous.get(node.id);
    return old ? { ...old, kind: node.kind, settings: { ...old.settings, ...node.settings }, enabled: node.settings.enabled !== false } : { id: node.id, kind: node.kind, enabled: node.settings.enabled !== false, settings: { ...node.settings }, inventory: {}, progress: 0, status: "idle" as const, produced: 0, consumed: 0 };
  }) };
}
function accepts(kind: MachineKind, portId: string, resourceId: string): boolean {
  if (kind === "storage") return true;
  return (INPUT_ACCEPTS[portId] ?? []).includes(resourceId);
}
export function stepSimulation(state: SimulationState, connections: NodeConnection[]): SimulationState {
  const nodes = state.nodes.map((node) => ({ ...node, inventory: { ...node.inventory }, settings: { ...node.settings } }));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  let transferred = 0;
  // Move material only when the destination port accepts that exact resource.
  for (const edge of connections) {
    const source = byId.get(edge.fromNodeId);
    const destination = byId.get(edge.toNodeId);
    if (!source || !destination || !source.enabled || !destination.enabled) continue;
    if (source.kind === "generator") continue;
    const resourceId = edge.resourceId || (source.kind === "mine" ? String(source.settings.resourceId || "iron_ore") : source.kind === "smelter" ? "iron_ingot" : source.kind === "refinery" ? "chemical_feedstock" : Object.keys(source.inventory).find((key) => (source.inventory[key] ?? 0) > 0));
    if (!resourceId || !accepts(destination.kind, edge.toPortId, resourceId)) continue;
    const available = source.inventory[resourceId] ?? 0;
    const room = BUFFER_CAPACITY - total(destination.inventory);
    const amount = Math.min(available, room, 10);
    if (amount <= 0) continue;
    source.inventory[resourceId] = available - amount;
    destination.inventory[resourceId] = (destination.inventory[resourceId] ?? 0) + amount;
    transferred += amount;
  }
  let producedThisTick = 0;
  let powerGenerated = 0;
  for (const node of nodes) {
    if (!node.enabled) { node.status = "disabled"; continue; }
    if (node.kind === "mine") {
      const resourceId = String(node.settings.resourceId || "iron_ore");
      if (total(node.inventory) < BUFFER_CAPACITY) {
        const amount = Math.min(2, BUFFER_CAPACITY - total(node.inventory));
        node.inventory[resourceId] = (node.inventory[resourceId] ?? 0) + amount;
        node.produced += amount; producedThisTick += amount; node.status = "running";
      } else node.status = "blocked";
      continue;
    }
    if (node.kind === "storage") { node.status = total(node.inventory) >= BUFFER_CAPACITY ? "blocked" : "idle"; continue; }
    if (node.kind === "generator") {
      if ((node.inventory.coal ?? 0) >= 1) { node.inventory.coal -= 1; node.consumed += 1; powerGenerated += 5; node.status = "running"; }
      else node.status = "blocked";
      continue;
    }
    const recipe = RECIPES[node.kind];
    if (!recipe) { node.status = "idle"; continue; }
    if (node.progress > 0) {
      node.progress -= 1;
      if (node.progress === 0) {
        node.inventory[recipe.output] = (node.inventory[recipe.output] ?? 0) + recipe.amount;
        node.produced += recipe.amount; producedThisTick += recipe.amount; node.status = "running";
      } else node.status = "running";
      continue;
    }
    const hasInputs = Object.entries(recipe.inputs).every(([resourceId, amount]) => (node.inventory[resourceId] ?? 0) >= amount);
    const hasRoom = total(node.inventory) - Object.values(recipe.inputs).reduce((sum, amount) => sum + amount, 0) + recipe.amount <= BUFFER_CAPACITY;
    if (hasInputs && hasRoom) {
      for (const [resourceId, amount] of Object.entries(recipe.inputs)) { node.inventory[resourceId] -= amount; node.consumed += amount; }
      node.progress = recipe.duration - 1;
      node.status = "running";
      if (node.progress === 0) { node.inventory[recipe.output] = (node.inventory[recipe.output] ?? 0) + recipe.amount; node.produced += recipe.amount; producedThisTick += recipe.amount; }
    } else node.status = "blocked";
  }
  return { tick: state.tick + 1, nodes, totalProduced: state.totalProduced + producedThisTick, totalTransferred: state.totalTransferred + transferred, powerGenerated: state.powerGenerated + powerGenerated };
}
