import type { FactoryGraph } from "../graph/types";

export type MachineRuntimeState = "idle" | "extracting" | "processing" | "waiting-input" | "waiting-output" | "paused" | "no-power";

export interface ActiveRecipe {
  recipeId: string;
  remainingSeconds: number;
}

export interface MachineRuntimeStatus {
  state: MachineRuntimeState;
  reason?: string;
}

export interface SimulationState {
  elapsedSeconds: number;
  inventory: Record<string, Record<string, number>>;
  activeRecipes: Record<string, ActiveRecipe>;
  machineStatus: Record<string, MachineRuntimeStatus>;
  produced: Record<string, number>;
  transferred: Record<string, number>;
  cyclesCompleted: Record<string, number>;
}

export interface SimulationOptions {
  storageCapacityPerResource?: number;
  availablePowerMw?: number;
}

export function createSimulationState(): SimulationState {
  return {
    elapsedSeconds: 0,
    inventory: {},
    activeRecipes: {},
    machineStatus: {},
    produced: {},
    transferred: {},
    cyclesCompleted: {}
  };
}

export function getInventoryAmount(state: SimulationState, nodeId: string, resourceId: string): number {
  return state.inventory[nodeId]?.[resourceId] ?? 0;
}

export function getTotalInventory(state: SimulationState, nodeId: string): number {
  return Object.values(state.inventory[nodeId] ?? {}).reduce((sum, amount) => sum + amount, 0);
}
