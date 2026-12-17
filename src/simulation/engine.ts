import { machines, recipes, resources } from "../content";
import type { FactoryGraph, GraphNode } from "../graph/types";
import type { MachineDefinition, RecipeDefinition } from "../content/types";
import { createSimulationState } from "./types";
import type { SimulationOptions, SimulationState } from "./types";

const DEFAULT_CAPACITY = 1000;
const EPSILON = 1e-9;
const machineById = new Map(machines.map((machine) => [machine.id, machine]));
const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));
const resourceById = new Map(resources.map((resource) => [resource.id, resource]));

function amountAt(state: SimulationState, nodeId: string, resourceId: string): number {
  return state.inventory[nodeId]?.[resourceId] ?? 0;
}

function setAmount(state: SimulationState, nodeId: string, resourceId: string, amount: number): void {
  const nodeInventory = state.inventory[nodeId] ?? (state.inventory[nodeId] = {});
  if (amount <= EPSILON) delete nodeInventory[resourceId];
  else nodeInventory[resourceId] = amount;
}

function reservedOutputs(state: SimulationState, nodeId: string): Record<string, number> {
  const reserved: Record<string, number> = {};
  const active = state.activeRecipes[nodeId];
  const recipe = active ? recipeById.get(active.recipeId) : undefined;
  recipe?.outputs.forEach((output) => { reserved[output.resourceId] = (reserved[output.resourceId] ?? 0) + output.amount; });
  return reserved;
}

function canFitOutputs(state: SimulationState, nodeId: string, recipe: RecipeDefinition, capacity: number): boolean {
  const reserved = reservedOutputs(state, nodeId);
  return recipe.outputs.every((output) =>
    amountAt(state, nodeId, output.resourceId) + (reserved[output.resourceId] ?? 0) + output.amount <= capacity + EPSILON
  );
}

function hasInputs(state: SimulationState, nodeId: string, recipe: RecipeDefinition): boolean {
  return recipe.inputs.every((input) => amountAt(state, nodeId, input.resourceId) + EPSILON >= input.amount);
}

function reserveInputs(state: SimulationState, nodeId: string, recipe: RecipeDefinition): void {
  recipe.inputs.forEach((input) => setAmount(state, nodeId, input.resourceId, amountAt(state, nodeId, input.resourceId) - input.amount));
}

function completeRecipe(state: SimulationState, nodeId: string, recipe: RecipeDefinition): void {
  recipe.outputs.forEach((output) => {
    setAmount(state, nodeId, output.resourceId, amountAt(state, nodeId, output.resourceId) + output.amount);
    state.produced[output.resourceId] = (state.produced[output.resourceId] ?? 0) + output.amount;
  });
  state.cyclesCompleted[nodeId] = (state.cyclesCompleted[nodeId] ?? 0) + 1;
  delete state.activeRecipes[nodeId];
}

function isExtractor(machine: MachineDefinition): boolean {
  return machine.sector === "extraction" && machine.ports.some((port) => port.direction === "output") &&
    !machine.ports.some((port) => port.direction === "input");
}

function reservePower(machine: MachineDefinition, recipe: RecipeDefinition | undefined, availablePowerMw: number | undefined): boolean {
  if (availablePowerMw === undefined) return true;
  return Math.max(machine.powerDemandMw, recipe?.powerDemandMw ?? 0) <= availablePowerMw + EPSILON;
}

export function tickSimulation(
  graph: FactoryGraph,
  previous: SimulationState,
  deltaSeconds: number,
  options: SimulationOptions = {}
): SimulationState {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return previous;
  const delta = Math.min(deltaSeconds, 60);
  const capacity = options.storageCapacityPerResource ?? DEFAULT_CAPACITY;
  const state: SimulationState = {
    elapsedSeconds: previous.elapsedSeconds + delta,
    inventory: Object.fromEntries(Object.entries(previous.inventory).map(([nodeId, stock]) => [nodeId, { ...stock }])),
    activeRecipes: Object.fromEntries(Object.entries(previous.activeRecipes).map(([nodeId, active]) => [nodeId, { ...active }])),
    machineStatus: { ...previous.machineStatus },
    produced: { ...previous.produced },
    transferred: { ...previous.transferred },
    cyclesCompleted: { ...previous.cyclesCompleted }
  };

  // Extractors add raw resources at their declared output-port rate.
  for (const node of graph.nodes) {
    const machine = machineById.get(node.machineId);
    if (!machine || !node.enabled || !isExtractor(machine)) continue;
    if (!reservePower(machine, undefined, options.availablePowerMw)) {
      state.machineStatus[node.id] = { state: "no-power", reason: "Insufficient available power." };
      continue;
    }
    let generated = false;
    for (const port of machine.ports.filter((item) => item.direction === "output")) {
      const resourceId = port.accepts[0];
      if (!resourceId) continue;
      const amount = Math.min(port.ratePerSecond * delta, Math.max(0, capacity - amountAt(state, node.id, resourceId)));
      if (amount <= EPSILON) continue;
      setAmount(state, node.id, resourceId, amountAt(state, node.id, resourceId) + amount);
      state.produced[resourceId] = (state.produced[resourceId] ?? 0) + amount;
      generated = true;
    }
    state.machineStatus[node.id] = generated ? { state: "extracting" } : { state: "waiting-output", reason: "Extractor storage is full." };
  }

  // Move resources along edges. Each edge is independently rate-limited.
  for (const edge of graph.edges) {
    const source = graph.nodes.find((node) => node.id === edge.fromNodeId);
    const target = graph.nodes.find((node) => node.id === edge.toNodeId);
    if (!source?.enabled || !target?.enabled) continue;
    const available = amountAt(state, source.id, edge.resourceId);
    const room = Math.max(0, capacity - amountAt(state, target.id, edge.resourceId) - (reservedOutputs(state, target.id)[edge.resourceId] ?? 0));
    const moved = Math.min(available, edge.maxRatePerSecond * delta, room);
    if (moved <= EPSILON) continue;
    setAmount(state, source.id, edge.resourceId, available - moved);
    setAmount(state, target.id, edge.resourceId, amountAt(state, target.id, edge.resourceId) + moved);
    state.transferred[edge.resourceId] = (state.transferred[edge.resourceId] ?? 0) + moved;
  }

  // Reserve every recipe's full input set atomically, then complete its cycle.
  for (const node of graph.nodes) {
    const machine = machineById.get(node.machineId);
    if (!machine) continue;
    if (!node.enabled) {
      state.machineStatus[node.id] = { state: "paused" };
      continue;
    }
    if (isExtractor(machine)) continue;
    const machineRecipes = machine.recipeIds.map((id) => recipeById.get(id)).filter((item): item is RecipeDefinition => Boolean(item));
    if (machineRecipes.length === 0) {
      state.machineStatus[node.id] = { state: "idle" };
      continue;
    }

    let remainingDelta = delta;
    let cyclesThisTick = 0;
    while (remainingDelta > EPSILON && cyclesThisTick < 100) {
      let active = state.activeRecipes[node.id];
      let recipe = active ? recipeById.get(active.recipeId) : undefined;
      if (!active || !recipe) {
        const eligible = machineRecipes.find((candidate) => hasInputs(state, node.id, candidate));
        if (!eligible) {
          state.machineStatus[node.id] = { state: "waiting-input", reason: "Waiting for all recipe inputs." };
          break;
        }
        if (!canFitOutputs(state, node.id, eligible, capacity)) {
          state.machineStatus[node.id] = { state: "waiting-output", reason: "Output storage is full." };
          break;
        }
        if (!reservePower(machine, eligible, options.availablePowerMw)) {
          state.machineStatus[node.id] = { state: "no-power", reason: "Insufficient available power." };
          break;
        }
        reserveInputs(state, node.id, eligible);
        active = { recipeId: eligible.id, remainingSeconds: eligible.durationSeconds };
        state.activeRecipes[node.id] = active;
        recipe = eligible;
      }
      if (!reservePower(machine, recipe, options.availablePowerMw)) {
        state.machineStatus[node.id] = { state: "no-power", reason: "Insufficient available power." };
        break;
      }
      const consumedTime = Math.min(remainingDelta, active.remainingSeconds);
      active.remainingSeconds -= consumedTime;
      remainingDelta -= consumedTime;
      state.machineStatus[node.id] = { state: "processing" };
      if (active.remainingSeconds <= EPSILON) {
        completeRecipe(state, node.id, recipe);
        cyclesThisTick += 1;
      } else {
        break;
      }
    }
  }
  return state;
}

export function createInitialSimulationState(): SimulationState {
  return createSimulationState();
}
