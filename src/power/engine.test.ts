import { describe, expect, it } from "vitest";
import { machines } from "../content";
import { createEmptyGraph, placeMachine } from "../graph/engine";
import { createSimulationState } from "../simulation/types";
import { createPowerRuntimeState, DEFAULT_POWER_SETTINGS } from "./types";
import { dispatchPower } from "./engine";

function graphWith(...machineIds: string[]) {
  let graph = createEmptyGraph();
  for (const id of machineIds) {
    const result = placeMachine(graph, machines.find((machine) => machine.id === id), { x: graph.nodes.length * 240, y: 0 });
    if (!result.ok) throw new Error(result.error.message);
    graph = result.value.graph;
  }
  return graph;
}

describe("power dispatch", () => {
  it("uses solar generation to supply a machine with matching demand", () => {
    const graph = graphWith("solar_panel", "iron_extractor");
    const result = dispatchPower(graph, createSimulationState(), createPowerRuntimeState(), 1, DEFAULT_POWER_SETTINGS);
    expect(result.state.solarGenerationMw).toBe(2);
    expect(result.state.totalDemandMw).toBe(2);
    expect(result.poweredNodeIds).toContain("node-2");
    expect(result.state.shortageMw).toBe(0);
  });

  it("only dispatches generators connected to the Factory Grid when topology is supplied", () => {
    const graph = graphWith("solar_panel", "iron_extractor");
    const isolated = dispatchPower(graph, createSimulationState(), createPowerRuntimeState(), 1, DEFAULT_POWER_SETTINGS, { connectedPowerNodeIds: [] });
    expect(isolated.state.solarGenerationMw).toBe(0);
    expect(isolated.poweredNodeIds).toEqual([]);
    const connected = dispatchPower(graph, createSimulationState(), createPowerRuntimeState(), 1, DEFAULT_POWER_SETTINGS, { connectedPowerNodeIds: ["node-1"] });
    expect(connected.state.solarGenerationMw).toBe(2);
    expect(connected.poweredNodeIds).toContain("node-2");
  });

  it("blocks production when generation is insufficient and grid import is disabled", () => {
    const graph = graphWith("iron_extractor");
    const result = dispatchPower(graph, createSimulationState(), createPowerRuntimeState(), 1, DEFAULT_POWER_SETTINGS);
    expect(result.poweredNodeIds).toEqual([]);
    expect(result.state.shortageMw).toBe(2);
  });

  it("imports electricity up to the configured limit when enabled", () => {
    const graph = graphWith("iron_extractor");
    const result = dispatchPower(graph, createSimulationState(), createPowerRuntimeState(), 60, {
      ...DEFAULT_POWER_SETTINGS,
      gridImportEnabled: true,
      importLimitMw: 2
    });
    expect(result.poweredNodeIds).toContain("node-1");
    expect(result.state.gridImportMw).toBe(2);
    expect(result.state.importedEnergyMwh).toBeCloseTo(2 / 60);
    expect(result.state.electricityCost).toBeCloseTo(4);
  });

  it("charges batteries from renewable surplus", () => {
    const graph = graphWith("solar_panel", "battery_bank");
    const result = dispatchPower(graph, createSimulationState(), createPowerRuntimeState(), 60, DEFAULT_POWER_SETTINGS);
    expect(result.state.batteryChargeMw).toBe(2);
    expect(result.state.batteryEnergyMwh["node-2"]).toBeCloseTo(0.03);
  });

  it("discharges batteries to cover demand above renewable generation", () => {
    const graph = graphWith("iron_extractor", "battery_bank");
    const previous = { ...createPowerRuntimeState(), batteryEnergyMwh: { "node-2": 10 } };
    const result = dispatchPower(graph, createSimulationState(), previous, 60, DEFAULT_POWER_SETTINGS);
    expect(result.poweredNodeIds).toContain("node-1");
    expect(result.state.batteryDischargeMw).toBe(2);
    expect(result.state.batteryEnergyMwh["node-2"]).toBeLessThan(10);
  });

  it("exports only surplus electricity when export is enabled", () => {
    const graph = graphWith("solar_panel");
    const result = dispatchPower(graph, createSimulationState(), createPowerRuntimeState(), 3600, {
      ...DEFAULT_POWER_SETTINGS,
      gridExportEnabled: true,
      exportLimitMw: 1
    });
    expect(result.state.gridExportMw).toBe(1);
    expect(result.state.exportedEnergyMwh).toBeCloseTo(1 / 60);
    expect(result.state.electricityRevenue).toBeCloseTo(1);
  });

  it("limits grid import to the player's remaining electricity budget", () => {
    const graph = graphWith("iron_extractor");
    const result = dispatchPower(
      graph,
      createSimulationState(),
      createPowerRuntimeState(),
      60,
      { ...DEFAULT_POWER_SETTINGS, gridImportEnabled: true, importLimitMw: 20 },
      { availableImportCredits: 0.01 }
    );
    expect(result.state.gridImportMw).toBeCloseTo(0.005);
    expect(result.state.importedEnergyMwh).toBeCloseTo(0.01 / 120);
    expect(result.poweredNodeIds).toEqual([]);
    expect(result.state.shortageMw).toBeCloseTo(2);
  });
});
