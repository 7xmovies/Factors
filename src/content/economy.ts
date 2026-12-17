import type { EconomyDefinition } from "./types";

export const economy: EconomyDefinition = {
  currency: "credits",
  startingBalance: 10000,
  pricingModel: "bounded-hybrid",
  marketUpdateIntervalSeconds: 300,
  maximumPriceChangePercent: 12,
  minimumSellPriceMultiplier: 0.65,
  maximumSellPriceMultiplier: 1.5,
  defaultAutoSaleReserve: 0,
  transactionCategories: ["resource-buy", "resource-sale", "construction", "maintenance", "research", "electricity-import", "electricity-export", "contract-reward", "expansion"],
  rules: {
    useIntegerCredits: true,
    requireSufficientFunds: true,
    settleElectricityByMwh: true,
    protectReservedInventory: true,
    autoSaleRequiresExplicitOptIn: true
  }
};
