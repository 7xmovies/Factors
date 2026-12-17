import { describe, expect, it } from "vitest";
import { createEmptyGraph, placeMachine } from "../graph/engine";
import { machines } from "../content";
import { createEconomyState } from "./types";
import { buyResource, configureAutoSell, getMarketPrice, getProtectedInventory, getSellableMachineInventory, runAutomaticSales, sellResource, setAutoSellEnabled } from "./market";
import { createSimulationState } from "../simulation/types";

describe("market trading", () => {
  it("buys resources into the warehouse and deducts the exact total", () => {
    const result = buyResource(createEconomyState(), "iron_ore", 10, 1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.balanceMilliCredits).toBe(9_914_400);
    expect(result.state.warehouseInventory.iron_ore).toBe(10);
    expect(result.state.ledger[0]).toMatchObject({
      category: "market-purchase",
      resourceId: "iron_ore",
      quantity: 10,
      amountMilliCredits: -85_600
    });
  });

  it("rejects purchases atomically when funds or warehouse capacity are insufficient", () => {
    const poor = buyResource(createEconomyState(1), "iron_ore", 10, 1);
    expect(poor.ok).toBe(false);
    expect(poor.state.balanceMilliCredits).toBe(1000);
    const full = buyResource({
      ...createEconomyState(),
      warehouseInventory: { iron_ore: 499 }
    }, "iron_ore", 2, 1);
    expect(full.ok).toBe(false);
    expect(full.state.warehouseInventory.iron_ore).toBe(499);
  });

  it("sells warehouse stock and credits the wallet", () => {
    const bought = buyResource(createEconomyState(), "iron_ore", 10, 1);
    if (!bought.ok) return;
    const sold = sellResource(bought.state, "iron_ore", 4, 10, 2, "warehouse");
    expect(sold.ok).toBe(true);
    if (!sold.ok) return;
    expect(sold.state.warehouseInventory.iron_ore).toBe(6);
    expect(sold.state.balanceMilliCredits).toBeGreaterThan(bought.state.balanceMilliCredits);
    expect(sold.state.ledger[0]?.category).toBe("market-sale");
  });

  it("protects a complete next recipe input set from sale", () => {
    const placed = placeMachine(createEmptyGraph(), machines.find((machine) => machine.id === "smelter")!, { x: 0, y: 0 });
    if (!placed.ok) return;
    const simulation = createSimulationState();
    simulation.inventory["node-1"] = { iron_ore: 5, coal: 2 };
    const protectedStock = getProtectedInventory(placed.value.graph, simulation, "iron_ore");
    expect(protectedStock["node-1"]).toBe(3);
    expect(getSellableMachineInventory(placed.value.graph, simulation, "iron_ore")).toBe(2);
  });

  it("does not reserve partial or paused machine inputs", () => {
    const placed = placeMachine(createEmptyGraph(), machines.find((machine) => machine.id === "smelter")!, { x: 0, y: 0 });
    if (!placed.ok) return;
    const simulation = createSimulationState();
    simulation.inventory["node-1"] = { iron_ore: 2, coal: 2 };
    expect(getProtectedInventory(placed.value.graph, simulation, "iron_ore")["node-1"]).toBeUndefined();
    const paused = { ...placed.value.graph, nodes: placed.value.graph.nodes.map((node) => ({ ...node, enabled: false })) };
    simulation.inventory["node-1"] = { iron_ore: 5, coal: 2 };
    expect(getProtectedInventory(paused, simulation, "iron_ore")["node-1"]).toBeUndefined();
  });

  it("moves prices in the direction of trading but keeps them bounded", () => {
    let state = createEconomyState();
    for (let tick = 1; tick <= 20; tick += 1) {
      const result = buyResource(state, "iron_ore", 500, tick);
      if (!result.ok) break;
      state = result.state;
    }
    expect(getMarketPrice(state, "iron_ore")).toBeLessThanOrEqual(8 * 1.12 + 1e-9);
    expect(getMarketPrice(state, "iron_ore")).toBeGreaterThanOrEqual(8);
  });

  it("prevents instant buy-sell arbitrage through a bid-ask spread", () => {
    const initial = createEconomyState();
    const bought = buyResource(initial, "iron_ore", 10, 1);
    if (!bought.ok) return;
    const sold = sellResource(bought.state, "iron_ore", 10, 10, 2, "warehouse");
    expect(sold.ok).toBe(true);
    if (!sold.ok) return;
    expect(sold.state.balanceMilliCredits).toBeLessThan(initial.balanceMilliCredits);
  });

  it("prevents reverse arbitrage after selling stock moves the mid-price down", () => {
    const initial = createEconomyState();
    const sold = sellResource(initial, "iron_ore", 500, 500, 1, "node-1");
    expect(sold.ok).toBe(true);
    if (!sold.ok) return;
    const bought = buyResource(sold.state, "iron_ore", 500, 2);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.state.balanceMilliCredits).toBeLessThan(initial.balanceMilliCredits);
  });

  it("keeps automatic selling disabled until the factory owner enables it", () => {
    const initial = {
      ...createEconomyState(),
      warehouseInventory: { iron_ore: 20 }
    };
    const configured = configureAutoSell(initial, "iron_ore", { enabled: true, reserveQuantity: 5 });
    const result = runAutomaticSales(configured, createEmptyGraph(), createSimulationState(), 1);
    expect(result.state.warehouseInventory.iron_ore).toBe(20);
    expect(result.state.ledger).toHaveLength(0);
  });

  it("sells warehouse surplus while retaining the configured reserve", () => {
    const initial = {
      ...createEconomyState(),
      warehouseInventory: { iron_ore: 20 }
    };
    const configured = setAutoSellEnabled(configureAutoSell(initial, "iron_ore", {
      enabled: true,
      reserveQuantity: 5
    }), true);
    const result = runAutomaticSales(configured, createEmptyGraph(), createSimulationState(), 1);
    expect(result.state.warehouseInventory.iron_ore).toBe(5);
    expect(result.soldQuantities.iron_ore).toBe(15);
    expect(result.state.ledger[0]).toMatchObject({
      category: "market-sale",
      resourceId: "iron_ore",
      quantity: 15
    });
    expect(result.state.balanceMilliCredits).toBeGreaterThan(initial.balanceMilliCredits);
  });

  it("does not sell below the configured minimum price", () => {
    const initial = {
      ...createEconomyState(),
      warehouseInventory: { iron_ore: 20 }
    };
    const configured = setAutoSellEnabled(configureAutoSell(initial, "iron_ore", {
      enabled: true,
      reserveQuantity: 0,
      minimumPrice: 8
    }), true);
    const result = runAutomaticSales(configured, createEmptyGraph(), createSimulationState(), 1);
    expect(result.state.warehouseInventory.iron_ore).toBe(20);
    expect(result.state.ledger).toHaveLength(0);
  });

  it("protects complete active recipe inputs when automatically selling machine stock", () => {
    const placed = placeMachine(createEmptyGraph(), machines.find((machine) => machine.id === "smelter")!, { x: 0, y: 0 });
    if (!placed.ok) return;
    const simulation = createSimulationState();
    simulation.inventory["node-1"] = { iron_ore: 10, coal: 2 };
    const configured = setAutoSellEnabled(configureAutoSell(createEconomyState(), "iron_ore", {
      enabled: true,
      reserveQuantity: 0
    }), true);
    const result = runAutomaticSales(configured, placed.value.graph, simulation, 1);
    expect(result.soldQuantities.iron_ore).toBe(7);
    expect(result.simulation.inventory["node-1"]?.iron_ore).toBe(3);
    expect(result.state.ledger[0]?.category).toBe("market-sale");
  });
});
