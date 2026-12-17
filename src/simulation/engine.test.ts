import { describe, expect, it } from "vitest";
import { machines } from "../content";
import { connectPorts, createEmptyGraph, placeMachine } from "../graph/engine";
import { createSimulationState, getInventoryAmount } from "./types";
import { tickSimulation } from "./engine";

const machine = (id: string) => machines.find((item) => item.id === id);

function buildGraph(ids: string[]) {
  let graph = createEmptyGraph();
  ids.forEach((id, index) => {
    const placed = placeMachine(graph, machine(id), { x: index * 240, y: 0 });
    if (placed.ok) graph = placed.value.graph;
  });
  return graph;
}

describe("production simulation", () => {
  it("generates raw material at the extractor port rate", () => {
    const graph = buildGraph(["iron_extractor"]);
    const state = tickSimulation(graph, createSimulationState(), 2);
    expect(getInventoryAmount(state, "node-1", "iron_ore")).toBe(4);
    expect(state.produced.iron_ore).toBe(4);
  });

  it("transfers resources through graph edges without creating inventory", () => {
    let graph = buildGraph(["iron_extractor", "smelter"]);
    const connected = connectPorts(graph, { nodeId: "node-1", portId: "ore" }, { nodeId: "node-2", portId: "feed" }, machines);
    if (!connected.ok) throw new Error(connected.error.message);
    graph = connected.value.graph;
    const state = tickSimulation(graph, createSimulationState(), 1);
    expect(getInventoryAmount(state, "node-1", "iron_ore")).toBe(0);
    expect(getInventoryAmount(state, "node-2", "iron_ore")).toBe(2);
    expect(state.transferred.iron_ore).toBe(2);
  });

  it("waits for every recipe input and reserves them atomically", () => {
    const graph = buildGraph(["smelter"]);
    const state = tickSimulation(graph, createSimulationState(), 10);
    expect(state.machineStatus["node-1"]?.state).toBe("waiting-input");
    expect(getInventoryAmount(state, "node-1", "iron_ore")).toBe(0);
    expect(getInventoryAmount(state, "node-1", "coal")).toBe(0);
  });

  it("completes a recipe after all required inputs arrive", () => {
    const graph = buildGraph(["iron_extractor", "coal_mine", "smelter"]);
    const ore = connectPorts(graph, { nodeId: "node-1", portId: "ore" }, { nodeId: "node-3", portId: "feed" }, machines);
    if (!ore.ok) throw new Error(ore.error.message);
    const fuel = connectPorts(ore.value.graph, { nodeId: "node-2", portId: "fuel" }, { nodeId: "node-3", portId: "fuel" }, machines);
    if (!fuel.ok) throw new Error(fuel.error.message);
    const state = tickSimulation(fuel.value.graph, createSimulationState(), 5);
    expect(state.cyclesCompleted["node-3"]).toBe(1);
    expect(getInventoryAmount(state, "node-3", "iron_ingot")).toBe(2);
  });

  it("pauses disabled machines and enforces available power when supplied", () => {
    let graph = buildGraph(["iron_extractor"]);
    graph = { ...graph, nodes: graph.nodes.map((node) => ({ ...node, enabled: false })) };
    const paused = tickSimulation(graph, createSimulationState(), 1);
    expect(paused.machineStatus["node-1"]?.state).toBe("paused");
    const poweredOff = tickSimulation(buildGraph(["iron_extractor"]), createSimulationState(), 1, { availablePowerMw: 0 });
    expect(poweredOff.machineStatus["node-1"]?.state).toBe("no-power");
    expect(getInventoryAmount(poweredOff, "node-1", "iron_ore")).toBe(0);
  });

  it("does not exceed target storage capacity", () => {
    const graph = buildGraph(["iron_extractor"]);
    const state = tickSimulation(graph, createSimulationState(), 10, { storageCapacityPerResource: 5 });
    expect(getInventoryAmount(state, "node-1", "iron_ore")).toBe(5);
  });
});
