export type EconomyCategory = "power" | "sales" | "maintenance" | "contracts" | "other";
export type EconomyTransactionType = "income" | "expense";

export interface EconomyTransaction {
  id: string;
  tick: number;
  type: EconomyTransactionType;
  category: EconomyCategory;
  amount: number;
  description: string;
  balanceAfter: number;
}

export interface EconomyState {
  tick: number;
  balance: number;
  lifetimeIncome: number;
  lifetimeExpenses: number;
  transactions: EconomyTransaction[];
}

export interface EconomyTickSettlement {
  tick: number;
  powerCost?: number;
  salesRevenue?: number;
  powerRevenue?: number;
  maintenanceCost?: number;
}

const MAX_TRANSACTIONS = 100;

export function createEconomyState(startingBalance = 5000): EconomyState {
  const balance = Math.max(0, Number.isFinite(startingBalance) ? startingBalance : 0);
  return { tick: 0, balance, lifetimeIncome: 0, lifetimeExpenses: 0, transactions: [] };
}

export function canAfford(state: EconomyState, amount: number): boolean {
  return Number.isFinite(amount) && amount >= 0 && state.balance >= amount;
}

export function applyEconomyTransaction(
  state: EconomyState,
  transaction: Omit<EconomyTransaction, "id" | "balanceAfter">,
): EconomyState {
  const amount = Number(transaction.amount);
  if (!Number.isFinite(amount) || amount <= 0) return state;

  if (transaction.type === "expense" && !canAfford(state, amount)) return state;

  const balance = transaction.type === "income" ? state.balance + amount : state.balance - amount;
  const entry: EconomyTransaction = {
    ...transaction,
    id: `tx-${transaction.tick}-${state.lifetimeIncome}-${state.lifetimeExpenses}-${state.balance}`,
    amount,
    balanceAfter: balance,
  };

  return {
    ...state,
    balance,
    lifetimeIncome: state.lifetimeIncome + (transaction.type === "income" ? amount : 0),
    lifetimeExpenses: state.lifetimeExpenses + (transaction.type === "expense" ? amount : 0),
    transactions: [...state.transactions, entry].slice(-MAX_TRANSACTIONS),
  };
}

export function settleEconomyTick(state: EconomyState, settlement: EconomyTickSettlement): EconomyState {
  let next = { ...state, tick: Math.max(state.tick, settlement.tick) };

  if ((settlement.powerCost ?? 0) > 0) {
    next = applyEconomyTransaction(next, {
      tick: settlement.tick,
      type: "expense",
      category: "power",
      amount: settlement.powerCost!,
      description: "Imported electricity",
    });
  }

  if ((settlement.powerRevenue ?? 0) > 0) {
    next = applyEconomyTransaction(next, {
      tick: settlement.tick,
      type: "income",
      category: "power",
      amount: settlement.powerRevenue!,
      description: "Electricity export",
    });
  }

  if ((settlement.maintenanceCost ?? 0) > 0) {
    next = applyEconomyTransaction(next, {
      tick: settlement.tick,
      type: "expense",
      category: "maintenance",
      amount: settlement.maintenanceCost!,
      description: "Factory maintenance",
    });
  }

  if ((settlement.salesRevenue ?? 0) > 0) {
    next = applyEconomyTransaction(next, {
      tick: settlement.tick,
      type: "income",
      category: "sales",
      amount: settlement.salesRevenue!,
      description: "Product sales",
    });
  }

  return next;
}

export function getEconomySummary(state: EconomyState) {
  return {
    balance: state.balance,
    lifetimeIncome: state.lifetimeIncome,
    lifetimeExpenses: state.lifetimeExpenses,
    netProfit: state.lifetimeIncome - state.lifetimeExpenses,
    transactionCount: state.transactions.length,
  };
}
