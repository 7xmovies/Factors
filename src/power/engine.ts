import { machines, recipes } from "../content";
import type { FactoryGraph } from "../graph/types";
import type { SimulationState } from "../simulation/types";
import type { PowerDispatchResult, PowerRuntimeState, PowerSettings } from "./types";

const EPSILON = 1e-9;
const BATTERY_CAPACITY_MWH = 20;
const BATTERY_RATE_MW = 5;
const BATTERY_ROUND_TRIP_EFFICIENCY = 0.9;
const POWER_SOURCES_AND_UTILITY = new Set(["solar_panel", "solar_farm", "wind_turbine", "coal_generator", "gas_generator", "battery_bank", "grid_connection", "grid_import", "grid_export"]);

const machineById = new Map(machines.map((machine) => [machine.id, machine]));
const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));

function machineDemand(nodeId: string, machineId: string, simulation: SimulationState): number {
  const machine = machineById.get(machineId);
  if (!machine) return 0;
  const activeRecipeId = simulation.activeRecipes[nodeId]?.recipeId;
  const activeDemand = activeRecipeId ? recipeById.get(activeRecipeId)?.powerDemandMw ?? 0 : 0;
  const maximumRecipeDemand = machine.recipeIds.reduce((maximum, recipeId) => Math.max(maximum, recipeById.get(recipeId)?.powerDemandMw ?? 0), 0);
  return Math.max(machine.powerDemandMw, activeDemand, maximumRecipeDemand);
}

export interface PowerDispatchOptions {
  availableImportCredits?: number;
  connectedPowerNodeIds?: string[];
}

export function dispatchPower(
  graph: FactoryGraph,
  simulation: SimulationState,
  previous: PowerRuntimeState,
  deltaSeconds: number,
  settings: PowerSettings,
  options: PowerDispatchOptions = {}
): PowerDispatchResult {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
    return { state: previous, poweredNodeIds: [] };
  }

  const delta = Math.min(deltaSeconds, 60);
  const hours = delta / 3600;
  const connectedPowerNodeIds = options.connectedPowerNodeIds ? new Set(options.connectedPowerNodeIds) : null;
  const isConnected = (nodeId: string) => !connectedPowerNodeIds || connectedPowerNodeIds.has(nodeId);
  const batteryNodes = graph.nodes.filter((node) => node.enabled && node.machineId === "battery_bank" && isConnected(node.id));
  const solarNodes = graph.nodes.filter((node) => node.enabled && node.machineId === "solar_panel" && isConnected(node.id));
  const solarFarmNodes = graph.nodes.filter((node) => node.enabled && node.machineId === "solar_farm" && isConnected(node.id));
  const windNodes = graph.nodes.filter((node) => node.enabled && node.machineId === "wind_turbine" && isConnected(node.id));
  const consumers = graph.nodes
    .filter((node) => node.enabled && !POWER_SOURCES_AND_UTILITY.has(node.machineId))
    .map((node) => ({ node, demand: machineDemand(node.id, node.machineId, simulation) }))
    .filter((item) => item.demand > EPSILON);

  const solarGenerationMw = solarNodes.length * 2 + solarFarmNodes.length * 5;
  const windGenerationMw = windNodes.length * 3;
  const renewableMw = solarGenerationMw + windGenerationMw;
  const totalDemandMw = consumers.reduce((sum, item) => sum + item.demand, 0);
  let deficitMw = Math.max(0, totalDemandMw - renewableMw);
  let surplusMw = Math.max(0, renewableMw - totalDemandMw);

  const batteryEnergyMwh = { ...previous.batteryEnergyMwh };
  for (const node of batteryNodes) {
    if (batteryEnergyMwh[node.id] === undefined) batteryEnergyMwh[node.id] = 0;
  }
  const reserveFraction = Math.min(100, Math.max(0, settings.batteryReservePercent)) / 100;
  let batteryDischargeMw = 0;
  if (deficitMw > EPSILON && hours > 0) {
    for (const node of batteryNodes) {
      const stored = batteryEnergyMwh[node.id] ?? 0;
      const reserve = BATTERY_CAPACITY_MWH * reserveFraction;
      const deliverableMwh = Math.max(0, stored - reserve) * BATTERY_ROUND_TRIP_EFFICIENCY;
      const outputMw = Math.min(BATTERY_RATE_MW, deliverableMwh / hours, deficitMw);
      if (outputMw <= EPSILON) continue;
      const deliveredMwh = outputMw * hours;
      batteryEnergyMwh[node.id] = Math.max(reserve, stored - deliveredMwh / BATTERY_ROUND_TRIP_EFFICIENCY);
      batteryDischargeMw += outputMw;
      deficitMw -= outputMw;
      if (deficitMw <= EPSILON) break;
    }
  }

  const affordableImportMw = settings.importPricePerMwh > 0
    ? Math.max(0, options.availableImportCredits ?? Number.POSITIVE_INFINITY) / (settings.importPricePerMwh * hours)
    : Number.POSITIVE_INFINITY;
  const gridImportMw = settings.gridImportEnabled
    ? Math.min(Math.max(0, settings.importLimitMw), deficitMw, affordableImportMw)
    : 0;
  const availableMw = renewableMw + batteryDischargeMw + gridImportMw;
  let remainingMw = availableMw;
  const poweredNodeIds: string[] = [];
  let servedDemandMw = 0;
  for (const item of consumers) {
    if (item.demand <= remainingMw + EPSILON) {
      poweredNodeIds.push(item.node.id);
      servedDemandMw += item.demand;
      remainingMw = Math.max(0, remainingMw - item.demand);
    }
  }

  // Charge batteries only from renewable surplus, never from grid imports.
  let batteryChargeMw = 0;
  if (surplusMw > EPSILON && hours > 0) {
    for (const node of batteryNodes) {
      const stored = batteryEnergyMwh[node.id] ?? 0;
      const roomMwh = Math.max(0, BATTERY_CAPACITY_MWH - stored);
      const inputMw = Math.min(BATTERY_RATE_MW, roomMwh / (hours * BATTERY_ROUND_TRIP_EFFICIENCY), surplusMw);
      if (inputMw <= EPSILON) continue;
      batteryEnergyMwh[node.id] = Math.min(BATTERY_CAPACITY_MWH, stored + inputMw * hours * BATTERY_ROUND_TRIP_EFFICIENCY);
      batteryChargeMw += inputMw;
      surplusMw -= inputMw;
      if (surplusMw <= EPSILON) break;
    }
  }

  const gridExportMw = settings.gridExportEnabled && gridImportMw <= EPSILON
    ? Math.min(Math.max(0, settings.exportLimitMw), surplusMw)
    : 0;
  const importedMwh = gridImportMw * hours;
  const exportedMwh = gridExportMw * hours;
  const state: PowerRuntimeState = {
    elapsedSeconds: previous.elapsedSeconds + delta,
    solarGenerationMw,
    windGenerationMw,
    batteryDischargeMw,
    batteryChargeMw,
    gridImportMw,
    gridExportMw,
    totalGenerationMw: renewableMw + batteryDischargeMw,
    totalDemandMw,
    servedDemandMw,
    shortageMw: Math.max(0, totalDemandMw - servedDemandMw),
    batteryEnergyMwh,
    importedEnergyMwh: previous.importedEnergyMwh + importedMwh,
    exportedEnergyMwh: previous.exportedEnergyMwh + exportedMwh,
    electricityCost: previous.electricityCost + importedMwh * settings.importPricePerMwh,
    electricityRevenue: previous.electricityRevenue + exportedMwh * settings.exportPricePerMwh
  };
  return { state, poweredNodeIds };
}
