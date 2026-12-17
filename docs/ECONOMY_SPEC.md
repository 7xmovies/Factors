# NODEWORKS — Finance and Market Specification

**Status:** Design baseline with live electricity settlement implemented. Other market and finance actions remain planned. All example prices and rates are balance configuration, not final constants.

## 1. Financial model

The economy uses credits (₡) and a hybrid market:
- Each item/service has a stable base price.
- Realized market prices may move within controlled bounds based on supply, demand, region, and player trading.
- All money changes are authoritative transactions in one ledger.
- UI balance is derived from the ledger/account state; it is never an independently edited display counter.

Use integer minor units or fixed-precision decimal arithmetic. Avoid floating-point rounding errors in purchases, sales, and energy settlement.

## 2. Player account

The account exposes:
- Current spendable balance.
- Optional approved credit facility and outstanding debt.
- Lifetime income and expenses.
- Current-period income, expenses, and net operating result.
- Recent transactions.

The displayed balance must update after completed sales, purchases, construction, research fees, electricity trades, contracts, expansion, and penalties.

### Insufficient funds
A transaction must be rejected atomically when the player cannot afford it, unless an explicitly enabled credit facility covers the shortfall. Rejection must not partially deduct money or grant the purchased item/service.

Emergency credit, if enabled, has a defined limit, fee/interest, repayment priority, and restrictions. It must not create an infinite money loop.

## 3. Ledger

Every transaction records:
- Stable transaction ID and simulation tick/time.
- Category and transaction type.
- Signed amount in credits.
- Quantity and unit price when applicable.
- Resource or service ID.
- Counterparty (market, external grid, contractor, supplier, etc.).
- Related machine, contract, expansion tier, or player action when applicable.
- A short human-readable description.

Suggested categories:
- Product sales.
- Material and fuel purchases.
- Electricity imports.
- Electricity exports.
- Construction and machine placement.
- Machine upgrades.
- Factory expansion.
- Research funding.
- Maintenance and operating fees.
- Contract rewards and penalties.
- Taxes/fees if introduced later.
- Credit facility drawdown and repayment.

Ledger entries are append-only. Corrections use explicit reversal/adjustment entries; never silently rewrite a completed transaction.

## 4. Revenue and cost reporting

Factory financial reports distinguish:
- **Revenue:** sales, export payments, contract rewards, and other income.
- **Direct costs:** purchased materials, fuel, and imported electricity.
- **Operating costs:** maintenance, fees, and other recurring costs.
- **Capital expenditure:** machines, infrastructure, and plot expansion.
- **Net operating result:** operating income minus operating costs for the selected period.
- **Cash balance:** actual available credits after all settled transactions.

Do not label revenue as profit. The player must be able to see whether a production chain is genuinely profitable after inputs, energy, fees, and operating costs.

## 5. Market buying and selling

### Buying
- Buy selected resources, fuels, and supported industrial inputs.
- Show available quantity, unit price, total cost, and market limits before confirmation.
- Revalidate price, stock, and funds at settlement.
- No partial purchase unless the UI explicitly offers a partial-quantity mode.

### Selling
- Support single-item sale, selected-quantity sale, and bulk sale.
- Show estimated proceeds before confirmation.
- Respect protected inventory, contract reservations, and machine input reservations.
- Automatic sales are configured per resource, never by one unsafe global sell switch.

Each automatic sale rule includes enable/disable, quantity or rate cap, minimum stock reserve, optional minimum price, and market destination. The market must not sell resources reserved for recipes or active contracts.

## 6. Electricity as a financial service

The Power House is the control office; the finance system settles its transactions.

### Import
- Imported energy is measured in MWh over a simulation interval.
- Cost = settled imported MWh × applicable import tariff, plus any explicitly defined fees.
- Respect contracted import MW capacity, grid availability, affordability/credit rules, and import policy.
- Record energy, tariff, total cost, interval, and external-grid counterparty.

### Export
- Exported energy is measured in MWh over a simulation interval.
- Revenue = settled exported MWh × applicable export tariff, minus any explicitly defined fees.
- Respect export MW capacity and the configured battery reserve / energy reserve policy.
- Never export energy already allocated to current factory demand.
- Record energy, tariff, total revenue, interval, and external-grid counterparty.

Power is MW (instantaneous rate); energy traded and billed is MWh (power integrated over time). Tariffs must clearly state whether they are per MWh. A one-minute tick at 6 MW corresponds to 0.1 MWh, not 6 MWh.

### Automatic grid policies
- Auto-import activates when demand cannot be met by configured generation and permitted battery discharge.
- Auto-export activates only after demand and configured charging/reserve priorities are satisfied.
- Use a threshold/deadband or minimum interval to prevent rapid import/export toggling.
- Player can disable automatic import or export independently.
- If funds or grid capacity are insufficient, show the shortfall and apply documented load-priority shedding.

## 7. Contracts and settlement

Contracts define required goods, quantities, quality if applicable, deadline, reward, and failure behavior. Delivery reserves the submitted inventory atomically and pays the reward exactly once. Contract rewards must not be granted twice after retry, reload, or duplicate event delivery.

## 8. Anti-exploit and consistency rules

- Every completed economic action has one stable transaction ID.
- Idempotency prevents duplicate charges or rewards.
- A failed action has no financial or inventory side effects.
- Inventory reservations prevent simultaneous sale and production consumption.
- Price bounds prevent extreme manipulation.
- Market supply/demand updates are deterministic and saveable.
- Offline progression, if added, must settle each interval exactly once.
- Save/load must not duplicate sales, imports, exports, expansion payments, or contract rewards.

## 9. Acceptance tests

1. Buy an input: balance decreases by the exact settled total and inventory increases once.
2. Sell a product: balance increases by exact proceeds and inventory decreases once.
3. Reject an unaffordable purchase without partial side effects.
4. Automatic sale respects machine and contract reserves.
5. Import power at a known tick duration and tariff; verify MWh and cost.
6. Export surplus at a known tick duration and tariff; verify MWh and revenue.
7. Confirm export cannot consume factory demand or protected reserve.
8. Verify ledger entries reconcile to account balance.
9. Retry a transaction event; verify it does not settle twice.
10. Expand factory; verify one debit, one capacity increase, and one ledger record.
11. Save/reload and verify balance, debt, ledger, market state, and reservations remain consistent.


## 10. Implemented electricity settlement (NODEWORKS Phase 6 starter)

The current application connects Power House grid trades to the live factory account:

- New factory accounts start with the configured 10,000 credits.
- The account uses integer milli-credits internally (1 credit = 1,000 milli-credits) so short simulation ticks do not accumulate floating-point money errors.
- Every simulation tick settles newly imported/exported MWh against the configured per-MWh tariff.
- Import settlement deducts credits; export settlement adds credits.
- Grid import dispatch is capped by the spendable account balance, including fractional milli-credit cost reserved between ticks. An unaffordable import cannot power a machine and cannot overdraw the account.
- The ledger records electricity category, signed amount, MWh, tariff, tick, transaction ID, and external-grid counterparty.
- A tick-based idempotency guard prevents duplicate settlement of the same simulation interval.
- The global balance HUD, Power House treasury, lifetime electricity expense/income and recent transaction list read from the same account state.

This is session runtime state in the current milestone. Durable IndexedDB save/load, cloud sync, general market purchases/sales, machine construction charges, maintenance, contracts, and full financial reporting remain future work.


## 11. Implemented starter industrial market

The Market workspace provides a first playable buy/sell loop:

- Tradable resources are sourced from the catalogue's `canBuy` and `canSell` flags.
- Purchases are atomically charged in milli-credits and added to a per-resource central warehouse. Warehouse capacity follows each resource's stack limit.
- Warehouse stock can be delivered to a selected machine only when that machine has a compatible input port. Delivery also checks the machine's local resource capacity.
- Sales can use warehouse stock or machine-local inventory. The machine-local sale quantity is reduced by the complete input set required for its next immediately eligible recipe. Inputs already reserved by an active recipe have already left local inventory and cannot be sold.
- A sale is rejected if it exceeds the available, unprotected stock. Failed purchases and sales have no balance, inventory, or ledger side effects.
- The first market pricing model adjusts a per-resource mid-price index in response to player buy/sell volume. The mid-price index is bounded to 88–112% of catalogue base price. A 7% bid/ask spread makes purchases cost 7% above the mid price and sales return 7% below it. The maximum single-trade mid-price movement is 12%, and the spread is sized to prevent immediate buy-then-sell or sell-then-buy loops from generating risk-free credits.
- Every completed purchase and sale records resource, quantity, unit price, signed milli-credit amount, simulation tick, counterparty, and description in the shared append-only ledger.
- General lifetime income/expense includes market and electricity activity. Separate lifetime electricity totals keep Power House reporting accurate.

This is the starter trading loop, not the final regional supply/demand simulation. Market stock replenishment, regional contracts, bulk/automatic sale rules, price updates over world time, persistent account/warehouse/ledger saves, and financial statements remain future work.


## 12. Implemented automatic selling policies

The Market workspace now includes a factory-wide automatic-selling master switch and independent policies for each sellable resource.

Each resource policy stores:
- Enabled/disabled status.
- Minimum reserve quantity to retain across the warehouse and machine inventories.
- Minimum acceptable sale price per unit. A value of zero accepts any current quote.

When the simulation is running, each simulation tick evaluates enabled policies:
1. Skip a resource when its current sell quote is below the configured price floor.
2. Calculate total warehouse and machine stock.
3. Calculate recipe-protected machine inputs and subtract them from saleable stock.
4. Retain the configured reserve in addition to all protected inputs.
5. Sell surplus warehouse stock first, then unprotected machine stock.
6. Recheck the live quote before each subsequent source sale and record every sale in the shared market ledger.

Automatic selling is disabled by default. Pausing the master switch preserves all resource policy settings. Manual selling remains available independently. Policies, account, warehouse, and ledger are currently runtime-only and are not yet saved across reloads.
