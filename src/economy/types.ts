export type LedgerCategory = "electricity-import" | "electricity-export" | "market-purchase" | "market-sale";

export interface LedgerEntry {
  id: string;
  tick: number;
  category: LedgerCategory;
  amountMilliCredits: number;
  energyMwh: number;
  unitPriceCreditsPerMwh: number;
  counterparty: "external-grid" | "industrial-market";
  description: string;
  resourceId?: string;
  quantity?: number;
}

export interface AutoSellPolicy {
  enabled: boolean;
  reserveQuantity: number;
  minimumPrice: number;
}

export interface EconomyState {
  balanceMilliCredits: number;
  lifetimeIncomeMilliCredits: number;
  lifetimeExpenseMilliCredits: number;
  lifetimeElectricityIncomeMilliCredits: number;
  lifetimeElectricityExpenseMilliCredits: number;
  importRemainderMilliCredits: number;
  exportRemainderMilliCredits: number;
  pendingImportEnergyMwh: number;
  pendingExportEnergyMwh: number;
  warehouseInventory: Record<string, number>;
  marketPriceIndex: Record<string, number>;
  autoSellEnabled: boolean;
  autoSellPolicies: Record<string, AutoSellPolicy>;
  lastSettlementTick: number;
  ledger: LedgerEntry[];
}

export interface ElectricitySettlement {
  state: EconomyState;
  importedCostCredits: number;
  exportedRevenueCredits: number;
}

export function createEconomyState(startingBalanceCredits = 10000): EconomyState {
  return {
    balanceMilliCredits: Math.max(0, Math.round(startingBalanceCredits * 1000)),
    lifetimeIncomeMilliCredits: 0,
    lifetimeExpenseMilliCredits: 0,
    lifetimeElectricityIncomeMilliCredits: 0,
    lifetimeElectricityExpenseMilliCredits: 0,
    importRemainderMilliCredits: 0,
    exportRemainderMilliCredits: 0,
    pendingImportEnergyMwh: 0,
    pendingExportEnergyMwh: 0,
    warehouseInventory: {},
    marketPriceIndex: {},
    autoSellEnabled: false,
    autoSellPolicies: {},
    lastSettlementTick: -1,
    ledger: []
  };
}

export function availableImportCredits(state: EconomyState): number {
  return Math.max(0, (state.balanceMilliCredits - state.importRemainderMilliCredits) / 1000);
}

export function settleElectricity(
  previous: EconomyState,
  importedEnergyMwh: number,
  exportedEnergyMwh: number,
  importPriceCreditsPerMwh: number,
  exportPriceCreditsPerMwh: number,
  tick: number
): ElectricitySettlement {
  if (!Number.isInteger(tick) || tick <= previous.lastSettlementTick) {
    return { state: previous, importedCostCredits: 0, exportedRevenueCredits: 0 };
  }

  const state: EconomyState = { ...previous, ledger: [...previous.ledger], lastSettlementTick: tick };
  let importedCostMilli = 0;
  let exportedRevenueMilli = 0;

  if (Number.isFinite(importedEnergyMwh) && importedEnergyMwh > 0 && importPriceCreditsPerMwh >= 0) {
    state.pendingImportEnergyMwh += importedEnergyMwh;
    const exactMilli = importedEnergyMwh * importPriceCreditsPerMwh * 1000 + state.importRemainderMilliCredits;
    importedCostMilli = Math.min(state.balanceMilliCredits, Math.floor(exactMilli + 1e-9));
    state.importRemainderMilliCredits = Math.max(0, exactMilli - importedCostMilli);
    if (importedCostMilli > 0) {
      state.balanceMilliCredits -= importedCostMilli;
      state.lifetimeExpenseMilliCredits += importedCostMilli;
      state.lifetimeElectricityExpenseMilliCredits += importedCostMilli;
      state.ledger.unshift({
        id: `electricity-import-${tick}`,
        tick,
        category: "electricity-import",
        amountMilliCredits: -importedCostMilli,
        energyMwh: state.pendingImportEnergyMwh,
        unitPriceCreditsPerMwh: importPriceCreditsPerMwh,
        counterparty: "external-grid",
        description: `Imported ${state.pendingImportEnergyMwh.toFixed(6)} MWh from the utility grid`
      });
      state.pendingImportEnergyMwh = 0;
    }
  }

  if (Number.isFinite(exportedEnergyMwh) && exportedEnergyMwh > 0 && exportPriceCreditsPerMwh >= 0) {
    state.pendingExportEnergyMwh += exportedEnergyMwh;
    const exactMilli = exportedEnergyMwh * exportPriceCreditsPerMwh * 1000 + state.exportRemainderMilliCredits;
    exportedRevenueMilli = Math.floor(exactMilli + 1e-9);
    state.exportRemainderMilliCredits = Math.max(0, exactMilli - exportedRevenueMilli);
    if (exportedRevenueMilli > 0) {
      state.balanceMilliCredits += exportedRevenueMilli;
      state.lifetimeIncomeMilliCredits += exportedRevenueMilli;
      state.lifetimeElectricityIncomeMilliCredits += exportedRevenueMilli;
      state.ledger.unshift({
        id: `electricity-export-${tick}`,
        tick,
        category: "electricity-export",
        amountMilliCredits: exportedRevenueMilli,
        energyMwh: state.pendingExportEnergyMwh,
        unitPriceCreditsPerMwh: exportPriceCreditsPerMwh,
        counterparty: "external-grid",
        description: `Exported ${state.pendingExportEnergyMwh.toFixed(6)} MWh to the utility grid`
      });
      state.pendingExportEnergyMwh = 0;
    }
  }

  return {
    state,
    importedCostCredits: importedCostMilli / 1000,
    exportedRevenueCredits: exportedRevenueMilli / 1000
  };
}

export function formatCreditBalance(balanceMilliCredits: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3
  }).format(balanceMilliCredits / 1000);
}
