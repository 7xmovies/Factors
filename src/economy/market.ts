import { machines, recipes, resources } from "../content";
import type { FactoryGraph } from "../graph/types";
import type { SimulationState } from "../simulation/types";
import type { EconomyState, LedgerEntry } from "./types";

const MIN_PRICE_INDEX = 8800;
const MAX_PRICE_INDEX = 11200;

export function getMarketPrice(state: EconomyState, resourceId: string): number {
  const resource = resources.find((item) => item.id === resourceId);
  if (!resource) return 0;
  return resource.basePrice * (state.marketPriceIndex[resourceId] ?? 10000) / 10000;
}

export function getMarketBuyPrice(state: EconomyState, resourceId: string): number {
  return getMarketPrice(state, resourceId) * 1.05;
}

export function getMarketSellPrice(state: EconomyState, resourceId: string): number {
  return getMarketPrice(state, resourceId) * 0.95;
}

function adjustPriceIndex(state: EconomyState, resourceId: string, quantity: number, stackLimit: number, direction: 1 | -1): void {
  const impact = Math.max(1, Math.round(quantity / Math.max(1, stackLimit) * 1200));
  const current = state.marketPriceIndex[resourceId] ?? 10000;
  state.marketPriceIndex[resourceId] = Math.min(MAX_PRICE_INDEX, Math.max(MIN_PRICE_INDEX, current + impact * direction));
}

function nextMarketState(previous: EconomyState): EconomyState {
  return { ...previous, ledger: [...previous.ledger], warehouseInventory: { ...previous.warehouseInventory }, marketPriceIndex: { ...previous.marketPriceIndex } };
}

function validQuantity(quantity: number): boolean {
  return Number.isFinite(quantity) && quantity > 0 && quantity <= 1_000_000;
}

function appendMarketEntry(state: EconomyState, entry: LedgerEntry): void {
  state.ledger.unshift(entry);
}

export type MarketActionResult =
  | { ok: true; state: EconomyState; totalCredits: number; unitPrice: number }
  | { ok: false; state: EconomyState; error: string };

export function buyResource(previous: EconomyState, resourceId: string, quantity: number, tick: number): MarketActionResult {
  const resource = resources.find((item) => item.id === resourceId);
  if (!resource || !resource.canBuy) return { ok: false, state: previous, error: "This resource is not available for purchase." };
  if (!validQuantity(quantity)) return { ok: false, state: previous, error: "Enter a valid quantity greater than zero." };
  const unitPrice = getMarketBuyPrice(previous, resourceId);
  const totalMilli = Math.round(unitPrice * quantity * 1000);
  if (totalMilli <= 0) return { ok: false, state: previous, error: "The purchase total is too small." };
  if (totalMilli > previous.balanceMilliCredits) return { ok: false, state: previous, error: "Insufficient credits. Reduce the quantity or sell stock first." };
  const currentStock = previous.warehouseInventory[resourceId] ?? 0;
  if (currentStock + quantity > resource.stackLimit + 1e-9) return { ok: false, state: previous, error: `Warehouse capacity is ${resource.stackLimit} units for this resource.` };

  const state = nextMarketState(previous);
  state.balanceMilliCredits -= totalMilli;
  state.lifetimeExpenseMilliCredits += totalMilli;
  state.warehouseInventory[resourceId] = currentStock + quantity;
  adjustPriceIndex(state, resourceId, quantity, resource.stackLimit, 1);
  appendMarketEntry(state, {
    id: `market-buy-${tick}-${resourceId}-${state.ledger.length}`,
    tick,
    category: "market-purchase",
    amountMilliCredits: -totalMilli,
    energyMwh: 0,
    unitPriceCreditsPerMwh: unitPrice,
    counterparty: "industrial-market",
    resourceId,
    quantity,
    description: `Purchased ${quantity.toFixed(2)} ${resource.name}`
  });
  return { ok: true, state, totalCredits: totalMilli / 1000, unitPrice };
}

export function getProtectedInventory(graph: FactoryGraph, simulation: SimulationState, resourceId: string): Record<string, number> {
  const protectedByNode: Record<string, number> = {};
  for (const node of graph.nodes) {
    if (!node.enabled || simulation.activeRecipes[node.id]) continue;
    const machine = machines.find((item) => item.id === node.machineId);
    if (!machine) continue;
    const inventory = simulation.inventory[node.id] ?? {};
    const eligibleRecipe = machine.recipeIds.map((id) => recipes.find((item) => item.id === id)).find((recipe) =>
      recipe && recipe.inputs.every((input) => (inventory[input.resourceId] ?? 0) + 1e-9 >= input.amount)
    );
    const protectedAmount = eligibleRecipe?.inputs.find((input) => input.resourceId === resourceId)?.amount ?? 0;
    if (protectedAmount > 0) protectedByNode[node.id] = protectedAmount;
  }
  return protectedByNode;
}

export function getSellableMachineInventory(graph: FactoryGraph, simulation: SimulationState, resourceId: string): number {
  const protectedStock = getProtectedInventory(graph, simulation, resourceId);
  return graph.nodes.reduce((total, node) => total + Math.max(0, (simulation.inventory[node.id]?.[resourceId] ?? 0) - (protectedStock[node.id] ?? 0)), 0);
}

export function sellResource(
  previous: EconomyState,
  resourceId: string,
  quantity: number,
  availableQuantity: number,
  tick: number,
  source: string
): MarketActionResult {
  const resource = resources.find((item) => item.id === resourceId);
  if (!resource || !resource.canSell) return { ok: false, state: previous, error: "This resource cannot be sold." };
  if (!validQuantity(quantity)) return { ok: false, state: previous, error: "Enter a valid quantity greater than zero." };
  if (quantity > availableQuantity + 1e-9) return { ok: false, state: previous, error: "Not enough sellable stock. Recipe inputs are protected." };
  const unitPrice = getMarketSellPrice(previous, resourceId);
  const totalMilli = Math.round(unitPrice * quantity * 1000);
  if (totalMilli <= 0) return { ok: false, state: previous, error: "The sale total is too small." };

  const state = nextMarketState(previous);
  state.balanceMilliCredits += totalMilli;
  state.lifetimeIncomeMilliCredits += totalMilli;
  if (source === "warehouse") {
    const stock = state.warehouseInventory[resourceId] ?? 0;
    if (quantity > stock + 1e-9) return { ok: false, state: previous, error: "Warehouse stock changed. Refresh the quantity and try again." };
    state.warehouseInventory[resourceId] = Math.max(0, stock - quantity);
    if (state.warehouseInventory[resourceId] <= 1e-9) delete state.warehouseInventory[resourceId];
  }
  adjustPriceIndex(state, resourceId, quantity, resource.stackLimit, -1);
  appendMarketEntry(state, {
    id: `market-sell-${tick}-${resourceId}-${state.ledger.length}`,
    tick,
    category: "market-sale",
    amountMilliCredits: totalMilli,
    energyMwh: 0,
    unitPriceCreditsPerMwh: unitPrice,
    counterparty: "industrial-market",
    resourceId,
    quantity,
    description: `Sold ${quantity.toFixed(2)} ${resource.name} from ${source === "warehouse" ? "warehouse" : source}`
  });
  return { ok: true, state, totalCredits: totalMilli / 1000, unitPrice };
}

export function deliverWarehouseStock(
  previous: EconomyState,
  resourceId: string,
  quantity: number,
  _targetNodeId: string
): { ok: true; state: EconomyState } | { ok: false; state: EconomyState; error: string } {
  if (!validQuantity(quantity)) return { ok: false, state: previous, error: "Enter a valid delivery quantity." };
  const resource = resources.find((item) => item.id === resourceId);
  const stock = previous.warehouseInventory[resourceId] ?? 0;
  if (!resource || quantity > stock + 1e-9) return { ok: false, state: previous, error: "Not enough warehouse stock." };
  const state = nextMarketState(previous);
  state.warehouseInventory[resourceId] = Math.max(0, stock - quantity);
  if (state.warehouseInventory[resourceId] <= 1e-9) delete state.warehouseInventory[resourceId];
  return { ok: true, state };
}
