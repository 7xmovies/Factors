import { describe, expect, it } from "vitest";
import { machines } from "../content";
import { connectPorts, createEmptyGraph, moveNode, placeMachine, removeNode, setNodeEnabled } from "./engine";

const machine = (id: string) => machines.find((item) => item.id === id);

describe("factory graph engine", () => {
  it("places uniquely identified machine nodes", () => {
    const first = placeMachine(createEmptyGraph(), machine("iron_extractor"), { x: 100, y: 80 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = placeMachine(first.value.graph, machine("smelter"), { x: 320, y: 80 });
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.value.node.id).toBe("node-2");
  });

  it("connects compatible output and input ports with a bounded rate", () => {
    let graph = createEmptyGraph();
    const source = placeMachine(graph, machine("iron_extractor"), { x: 0, y: 0 });
    expect(source.ok).toBe(true);
    if (!source.ok) return;
    graph = source.value.graph;
    const target = placeMachine(graph, machine("smelter"), { x: 300, y: 0 });
    expect(target.ok).toBe(true);
    if (!target.ok) return;
    graph = target.value.graph;
    const result = connectPorts(graph,
      { nodeId: "node-1", portId: "ore" },
      { nodeId: "node-2", portId: "feed" }, machines);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.edge.resourceId).toBe("iron_ore");
      expect(result.value.edge.maxRatePerSecond).toBe(2);
    }
  });

  it("rejects incompatible resources and wrong direction", () => {
    let graph = createEmptyGraph();
    const a = placeMachine(graph, machine("iron_extractor"), { x: 0, y: 0 });
    if (!a.ok) return;
    graph = a.value.graph;
    const b = placeMachine(graph, machine("steel_furnace"), { x: 0, y: 0 });
    if (!b.ok) return;
    graph = b.value.graph;
    const mismatch = connectPorts(graph, { nodeId: "node-1", portId: "ore" }, { nodeId: "node-2", portId: "iron" }, machines);
    expect(mismatch.ok).toBe(false);
    const reverse = connectPorts(graph, { nodeId: "node-2", portId: "iron" }, { nodeId: "node-1", portId: "ore" }, machines);
    expect(reverse.ok).toBe(false);
  });

  it("prevents port over-allocation", () => {
    let graph = createEmptyGraph();
    const source = placeMachine(graph, machine("iron_extractor"), { x: 0, y: 0 });
    if (!source.ok) return;
    graph = source.value.graph;
    const first = placeMachine(graph, machine("smelter"), { x: 0, y: 0 });
    if (!first.ok) return;
    graph = first.value.graph;
    const second = placeMachine(graph, machine("smelter"), { x: 0, y: 0 });
    if (!second.ok) return;
    graph = second.value.graph;
    const one = connectPorts(graph, { nodeId: "node-1", portId: "ore" }, { nodeId: "node-2", portId: "feed" }, machines);
    if (!one.ok) return;
    const two = connectPorts(one.value.graph, { nodeId: "node-1", portId: "ore" }, { nodeId: "node-3", portId: "feed" }, machines);
    expect(two.ok).toBe(false);
    if (!two.ok) expect(two.error.code).toBe("port-capacity-exceeded");
  });

  it("cascades edge removal and supports pausing a node", () => {
    let graph = createEmptyGraph();
    const a = placeMachine(graph, machine("iron_extractor"), { x: 0, y: 0 });
    if (!a.ok) return;
    graph = a.value.graph;
    const b = placeMachine(graph, machine("smelter"), { x: 0, y: 0 });
    if (!b.ok) return;
    graph = b.value.graph;
    const edge = connectPorts(graph, { nodeId: "node-1", portId: "ore" }, { nodeId: "node-2", portId: "feed" }, machines);
    if (!edge.ok) return;
    const paused = setNodeEnabled(edge.value.graph, "node-2", false);
    expect(paused.ok && paused.value.nodes[1].enabled).toBe(false);
    const removed = removeNode(edge.value.graph, "node-1");
    expect(removed.ok && removed.value.edges).toHaveLength(0);
  });
  it("requires a resource choice when ports share multiple resource types", () => {
    let graph = createEmptyGraph();
    const crusher = placeMachine(graph, machine("crusher"), { x: 0, y: 0 });
    if (!crusher.ok) return;
    graph = crusher.value.graph;
    const smelter = placeMachine(graph, machine("smelter"), { x: 0, y: 0 });
    if (!smelter.ok) return;
    graph = smelter.value.graph;
    const ambiguous = connectPorts(graph, { nodeId: "node-1", portId: "ore-out" }, { nodeId: "node-2", portId: "feed" }, machines);
    expect(ambiguous.ok).toBe(false);
    if (!ambiguous.ok) expect(ambiguous.error.code).toBe("ambiguous-resource");
    const selected = connectPorts(graph, { nodeId: "node-1", portId: "ore-out" }, { nodeId: "node-2", portId: "feed" }, machines, "copper_ore");
    expect(selected.ok).toBe(true);
  });

  it("moves nodes without changing their identity", () => {
    const placed = placeMachine(createEmptyGraph(), machine("iron_extractor"), { x: 10, y: 20 });
    if (!placed.ok) return;
    const moved = moveNode(placed.value.graph, placed.value.node.id, { x: 140, y: 90 });
    expect(moved.ok).toBe(true);
    if (moved.ok) expect(moved.value.nodes[0]).toMatchObject({ id: "node-1", x: 140, y: 90 });
  });
});

