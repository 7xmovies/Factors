# NODEWORKS — Production Simulation

## Scope
The production simulation is a pure TypeScript system independent of React rendering. It advances only through explicit time deltas and can be paused without losing runtime state.

## Tick order
1. Enabled extractors generate resources at their declared output-port rate.
2. Graph edges transfer resources from source inventory to destination inventory, bounded by edge rate and destination storage.
3. Enabled recipe machines reserve all inputs atomically, advance cycle time, and emit outputs only when a complete cycle finishes.
4. Runtime status reports extracting, processing, waiting-input, waiting-output, paused, no-power or idle.

## Invariants
- A tick with a non-positive or non-finite delta does not change state.
- Tick delta is bounded to 60 seconds to avoid unbounded catch-up work.
- A transfer removes exactly the amount it adds; no resource is created by transport.
- Recipe inputs are checked as a complete set before any input is consumed.
- Output capacity is checked and reserved before a recipe starts.
- Disabled nodes neither extract nor transfer nor process.
- Edge throughput is limited by maxRatePerSecond.
- Optional availablePowerMw lets tests or future power dispatch gate machines. Until Phase 5, the UI leaves this option unset so production can be tested independently of grid generation.

## Runtime state
The simulation tracks per-node inventories, active recipe cycles, machine runtime statuses, produced and transferred totals, completed cycles and elapsed simulation time. Runtime state is currently held in memory; durable saves are a later milestone.

## UI
The Factory toolbar starts/pauses the simulation. Machine nodes show runtime status. The machine inspector displays local inventory and completed cycles.

## Deliberate boundaries
This milestone does not implement electricity dispatch, fuel consumption for generators, market sales, maintenance costs, quality, waste/by-products or persistent saves. Those are separate systems.
