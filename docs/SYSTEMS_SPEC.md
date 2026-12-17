# NODEWORKS — Systems and Technical Architecture

**Status:** Target architecture for rebuilding the application.

## 1. Technology direction
- TypeScript.
- React + Vite application UI.
- PixiJS workspace renderer when graph scale warrants it.
- Zustand or equivalent predictable state store.
- IndexedDB local persistence.
- Capacitor Android packaging.
- Optional Node.js backend and PostgreSQL for future cloud sync.

Separate presentation, workspace renderer, graph engine, simulation, content, economy, progression, persistence, and optional online services. The simulation must run without React or a rendered canvas.

## 2. Graph model
Each node has a stable ID, machine kind, position, enabled state, settings, inventory/buffers, and operational status. Each port defines stable ID, direction, channel type, accepted resource IDs/categories, throughput, and optional voltage/pressure/quality constraints.

Reject self-links, missing nodes/ports, wrong directions, incompatible channels/resources, duplicate edges, occupied single-input ports, invalid cross-workspace links, and machine-specific constraint violations.

Factory and Power House are separate views over a shared typed network. Only explicitly supported electricity and fuel connections may cross zones.

## 3. Simulation invariants
1. Resource conservation: no unexplained creation or loss.
2. Atomic input reservation before recipe start.
3. No completion without output capacity.
4. Per-edge transfer limits.
5. Backpressure from full downstream buffers.
6. Deterministic logical ticks independent of render frame rate.
7. Stable IDs for nodes, edges, resources, recipes, transactions, and saves.
8. Explicit statuses: idle, running, blocked, disabled, no-power, no-fuel, charging, discharging, full, power-saved.
9. Every loss is attributable to sale, consumption, waste, spoilage, or a defined rule.
10. Versioned persistence with tested migrations.

For each tick, calculate connectivity and transfers; determine power availability; reserve recipe inputs; advance active jobs; complete jobs only when outputs fit; transfer outputs within throughput; update statuses; settle economy, XP, and research in their respective systems. Define reservation timing consistently to prevent double-consumption or duplicate outputs.

## 4. Power system

Units: MW for power, MWh for energy. Tick duration must be explicit. Electricity expense is based on energy, not just capacity.

Dispatch:
1. Calculate solar and wind output.
2. Dispatch fuel generators by priority, capacity, and available fuel.
3. Supply consumers by priority.
4. Discharge batteries within reserve and rate limits.
5. Import within grid capacity and affordability.
6. Shed low-priority demand if still short.
7. Charge batteries from surplus within target and rate limits.
8. Export remaining surplus within limits.

The exact generator and consumer allocation must be deterministic and documented.

Battery accounting:
- Charging adds input energy multiplied by charge efficiency.
- Discharging removes more stored energy than delivered according to discharge efficiency.
- Clamp stored energy to [0, capacity].
- Respect charge/discharge MW limits.
- Respect reserve and target policies.
- Do not charge and discharge simultaneously unless a future technology explicitly allows it.

Grid topology: each connected electricity component is an independent grid island. No power crosses disconnected islands. Cable capacity and equipment constraints limit throughput. Apply transmission losses once using a documented model. Generator fuel use depends on actual dispatched output, efficiency, and tick duration.

Expose generation, demand, imports, exports, battery flow, losses, and unserved demand. Machine status must explain power shortages and priority-based shedding.

## 5. Economy and market

Keep economy ledger separate from simulation state. Every transaction records stable ID, tick/time, type, resource/service, quantity, unit price, total, counterparty, and related machine/contract/action.

Use integer minor units or fixed-precision decimal arithmetic. Hybrid pricing uses stable base prices and bounded changes from supply, demand, and player trades.

Chain profitability includes input opportunity cost, machine maintenance, electricity/fuel, logistics, fees, sales, and contract rewards/penalties.

Automatic sale rules are per resource and include enable/disable, quantity/rate cap, minimum reserve, market destination, optional price threshold, and whitelist/blacklist. Never sell protected production stock through one global toggle.

## 6. Progression
Keep player level, research, mission state, and reputation separate but connected. XP thresholds and rewards are data-driven. Milestones require genuine achievements. Research technologies have stable IDs, costs, prerequisites, and explicit effects. Enforce unlocks in game logic, not only UI. Contract rewards must be granted exactly once.

## 7. Persistence
Use IndexedDB for active save and snapshots. Save schema version, game version, timestamp, player progression, ledger, market state, nodes, edges, inventories, power settings, research, missions, contracts, and regions. Autosave after safe state transitions. Keep a recoverable backup. Migrations must be deterministic and tested. Corrupt saves must not silently overwrite the last valid backup. Game remains playable offline; cloud sync is optional and later.

## 8. Mobile and performance
Separate simulation from rendering. Avoid rerendering the whole workspace every tick. Use stable node identity, memoized selectors, batched updates, and an appropriate graph renderer. Support touch targets, gestures, mid-range Android hardware, and optional reduced effects.

## 9. Testing
Unit tests: recipe reservation/completion, conservation, graph validation, throughput/backpressure, power dispatch, battery efficiency, fuel, imports/exports, market bounds, ledger arithmetic, XP, prerequisites, mission rewards, serialization, migrations.

Integration tests:
- Complete starter iron chain.
- Produce and sell steel.
- Operate solar plus battery.
- Operate solar plus grid import.
- Shed low-priority loads during shortage.
- Protect reserved inventory from automatic sale.
- Complete a contract exactly once.
- Save/reload without duplicated production or transactions.

A feature is complete only when state transitions, economics, persistence, and failure cases are tested—not merely when its UI appears.

## 10. Power Office, live HUD, and factory expansion

### Power House management office
Treat the Power House as the factory-wide power control and accounting interface. It reads the shared electrical network and exposes generation, demand, grid capacity, battery state, imports, exports, losses, and unserved demand. It owns player-facing controls for grid import/export policies, generator priorities, battery reserve/target, and load priorities.

Grid trading must be settled through the economy ledger:
- Import transaction: purchased energy × applicable import tariff, constrained by grid capacity and available credit/approved credit.
- Export transaction: delivered energy × applicable export tariff, constrained by export capacity and the configured reserve policy.
- Record tick/time, energy quantity, unit tariff, total, and grid counterparty.
- Prevent export of energy that is required to meet current demand or protected battery reserve.
- Automatic import/export policies must be deterministic, configurable, and explainable. Avoid oscillation around a deficit/surplus threshold by using configurable hysteresis or minimum transaction intervals.

### Persistent factory status HUD
Expose a compact read model for the always-visible Factory Workspace status strip. At minimum it contains current credit balance and current power consumption in MW; also expose generation, net grid flow, and battery state for responsive layouts. Derive values from authoritative economy and simulation state rather than maintaining duplicate mutable counters. Updates should be efficient and must not trigger full-canvas rerenders. The HUD is informational and opens detailed management screens on interaction; it is not the inspector.

### Factory plot expansion
Represent factory land/buildable capacity as versioned save data, separate from machine graph state. Define expansion tiers with stable IDs, dimensions or capacity units, costs, player-level/permit prerequisites, and optional regional restrictions.

Validation requirements:
- Purchase is atomic: check prerequisites and balance, deduct credits once, then increase plot capacity.
- Failed purchases change neither balance nor capacity.
- Expansion preserves every existing node ID, edge, coordinate, setting, and inventory.
- Existing layouts remain valid after an expansion; no automatic deletion or repositioning.
- UI availability is derived from progression and current tier, not trusted as the authority.
- Ledger each expansion purchase with tier, cost, and resulting capacity.

