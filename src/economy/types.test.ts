import { describe, expect, it } from "vitest";
import {
  availableImportCredits,
  createEconomyState,
  formatCreditBalance,
  settleElectricity
} from "./types";

describe("electricity economy settlement", () => {
  it("starts with the configured 10,000 credit balance", () => {
    const state = createEconomyState(10000);
    expect(state.balanceMilliCredits).toBe(10_000_000);
    expect(formatCreditBalance(state.balanceMilliCredits)).toBe("10,000.00");
  });

  it("deducts imported electricity using MWh and records an auditable ledger entry", () => {
    const result = settleElectricity(createEconomyState(), 0.1, 0, 120, 60, 1);
    expect(result.importedCostCredits).toBe(12);
    expect(result.state.balanceMilliCredits).toBe(9_988_000);
    expect(result.state.lifetimeExpenseMilliCredits).toBe(12_000);
    expect(result.state.ledger[0]).toMatchObject({
      id: "electricity-import-1",
      category: "electricity-import",
      amountMilliCredits: -12_000,
      energyMwh: 0.1,
      unitPriceCreditsPerMwh: 120,
      counterparty: "external-grid"
    });
  });

  it("credits exported electricity to the account", () => {
    const result = settleElectricity(createEconomyState(), 0, 0.5, 120, 60, 1);
    expect(result.exportedRevenueCredits).toBe(30);
    expect(result.state.balanceMilliCredits).toBe(10_030_000);
    expect(result.state.lifetimeIncomeMilliCredits).toBe(30_000);
    expect(result.state.ledger[0]?.amountMilliCredits).toBe(30_000);
  });

  it("carries fractional milli-credit values across short ticks without rounding drift", () => {
    let state = createEconomyState();
    for (let tick = 1; tick <= 4; tick += 1) {
      state = settleElectricity(state, 0.25 / 3600, 0, 120, 60, tick).state;
    }
    expect(state.balanceMilliCredits).toBe(9_999_967);
    expect(state.importRemainderMilliCredits).toBeCloseTo(0.3333333, 5);
    expect(state.ledger.reduce((total, entry) => total + entry.energyMwh, 0)).toBeCloseTo((4 * 0.25) / 3600, 8);
    expect(state.pendingImportEnergyMwh).toBe(0);
  });

  it("does not allow duplicate settlement for the same tick", () => {
    const first = settleElectricity(createEconomyState(), 0.1, 0, 120, 60, 8);
    const duplicate = settleElectricity(first.state, 0.1, 0, 120, 60, 8);
    expect(duplicate.state).toBe(first.state);
    expect(duplicate.state.ledger).toHaveLength(1);
  });

  it("exposes the real spendable amount after fractional import cost is reserved", () => {
    const state = {
      ...createEconomyState(1),
      importRemainderMilliCredits: 250
    };
    expect(availableImportCredits(state)).toBe(0.75);
  });
});
