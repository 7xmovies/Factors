# NODEWORKS — Development Roadmap

Implement one coherent milestone at a time. Do not add new systems until the current phase passes its acceptance criteria.

## Phase 0 — Design lock
Approve resources, machines, recipes, levels, unlock dependencies, economy, and power rules. Resolve units and provisional values. Deliverable: approved baseline.

## Phase 1 — Application foundation — COMPLETE
- [x] React + TypeScript + Vite application shell.
- [x] Canvas-first responsive workspace shell and separate Factory, Power House, and Factory Management views.
- [x] Collapsible machine library entry point and compact status HUD layout.
- [x] Typecheck, build, and test scripts plus initial unit/UI tests.
- [x] Install dependencies and run typecheck, tests, and production build in GitHub Actions.
- [x] Add GitHub Actions CI for pushes and pull requests to `main`.

Deliverable: minimal app shell with passing checks; the shell must not be described as a playable simulation.

## Phase 2 — Content schema — COMPLETE
- [x] Define typed resource, machine, port, recipe, and catalogue contracts.
- [x] Move starter resources, machines, and recipes into data modules.
- [x] Validate stable IDs, references, numeric values, recipe ownership, port resources, and input reachability.
- [x] Display the data-backed machine catalogue in the collapsible library.
- [x] Extend the registry across extraction, metallurgy, chemicals, electronics, manufacturing, logistics, power and support.
- [x] Add 49 resource/product definitions, 77 machine/infrastructure definitions and 27 recipes.
- [x] Add technology, mission, 30-level progression and economy content schemas.
- [x] Validate prerequisite cycles, unknown unlocks, machine unlock-level consistency, mission objectives/rewards, level thresholds, anti-farming bounds and economy safety rules.
- [x] Derive missing typed machine ports from recipe inputs/outputs and validate recipe-port compatibility.

Deliverable: complete first-pass data-driven content registry. Numeric balance remains provisional; systems are definitions only and are not yet simulated.

## Phase 3 — Graph engine — COMPLETE
- [x] Define stable graph node, edge, endpoint and error contracts.
- [x] Implement pure graph operations for placement, connection, movement, pause/resume and deletion.
- [x] Validate port direction, resource compatibility, duplicate edges and per-port transfer capacity.
- [x] Add a shared Zustand graph store.
- [x] Connect the Factory workspace to real node placement and typed port connections.
- [x] Make Power House and Factory Management read the same graph state.
- [x] Add touch/pointer node dragging and multi-resource connection selection.\n- [ ] Add graph pan/zoom, edge rerouting and richer inspector controls.
- [ ] Complete automated typecheck, test and production-build verification.

Deliverable: interactive, validated graph foundation; production simulation remains a later phase.

## Phase 4 — Production simulation
Implement deterministic ticks, atomic input reservation, recipe progress, output capacity, transfers, and backpressure. Deliverable: tested starter extraction and processing.

## Phase 5 — Power infrastructure
Implement solar, wind, fuel generators, batteries, grid imports/exports, substations, transformers, priorities, power saving, fuel accounting, and energy ledger. Deliverable: tested power scenarios and separate Power House.

## Phase 6 — Economy and market — IN PROGRESS
- [x] Create the starter factory treasury with 10,000 credits.
- [x] Use fixed-precision milli-credits for account balances and settlements.
- [x] Deduct utility electricity imports using actual imported MWh × tariff.
- [x] Credit electricity exports using actual exported MWh × tariff.
- [x] Enforce import affordability before dispatch; insufficient funds cannot overdraw the account or power an under-supplied machine.
- [x] Add append-only electricity transaction records with tick idempotency.
- [x] Connect the global balance HUD and Power House treasury/ledger to the same account.
- [x] Add an Industrial Market workspace with catalogue-backed resource buying and selling.
- [x] Add a central warehouse and compatible machine-input deliveries.
- [x] Protect the next immediately eligible recipe's full input set from machine-local sales.
- [x] Add bounded volume-responsive market prices and atomic affordability/capacity checks.
- [x] Record market purchases and sales in the shared append-only transaction ledger.
- [x] Keep electricity reporting separate from general market income and expenses.
- [x] Add factory-wide automatic-selling master switch, disabled by default.
- [x] Add per-resource automatic-selling enable, reserve quantity and minimum price settings.
- [x] Sell warehouse surplus first, then unprotected machine stock, during simulation ticks.
- [x] Preserve all recipe-protected inputs and configured reserve quantities.
- [x] Add automatic-sale revenue to the shared treasury and transaction ledger.
- [x] Test automatic selling, master switch, reserves, price floors and production protection.
- [ ] Add regional market stock, demand and scheduled price updates.
- [ ] Add construction, maintenance, research, contracts and expansion transactions.
- [ ] Add persistent account, automatic-sale policies, warehouse, price and ledger save/load plus financial reports.

Deliverable: playable starter market with manual and automatic trading, protected production stock, live treasury, central warehouse and transaction history. Full economy gameplay remains in progress.

## Phase 7 — Progression and research
Implement XP, level milestones, technology trees, missions, reputation, and enforced unlocks. Prevent trivial XP farming. Deliverable: playable chapters 1–3.

## Phase 8 — Workspace UX
Build canvas-first mobile workspace, touch placement/dragging/connecting, pan/zoom, machine library, on-demand inspector, and separate Power House. Deliverable: usable mobile and desktop workspace.

## Phase 9 — Save system
Add IndexedDB saves, autosave, snapshots, schema versioning, migrations, refresh/restart recovery tests. Deliverable: durable local saves.

## Phase 10 — Content expansion
Add chemicals, electronics, advanced manufacturing, robotics, aerospace, and regions in dependency order. Deliverable: chapters 4–10 content.

## Phase 11 — Balance and release
Run economy simulations and exploit tests, profile large graphs and Android performance, test offline and save recovery, then add optional Android packaging. Deliverable: release candidate.

## Working rules
1. Work on `main` unless explicitly told otherwise.
2. Make one coherent milestone per implementation pass.
3. Inspect the repository before editing.
4. Do not delete assets or user data without explicit authorization.
5. Run typecheck, tests, and build when application code exists.
6. Report exact commit and workflow status; never infer deployment success from a commit.
7. Do not claim a feature complete until acceptance tests pass.
8. Keep the node canvas as the primary gameplay surface.
9. Avoid UI-only placeholders without underlying systems.
10. Update these documents whenever a design decision changes.

## Design additions locked after Phase 0

- Power House is the factory's central power management office, including grid imports, surplus exports, battery policies, dispatch priorities, and electricity accounting.
- Factory Workspace keeps a compact live status HUD visible with current balance and power consumption; it must not become a permanently open inspector or obstruct the node canvas.
- Factory land/buildable space is expandable through paid, progression-gated upgrades. Expansion preserves existing machine layouts and is separate from machine-level upgrades.

Acceptance coverage must be included in the relevant implementation phases:
- Phase 5: grid import/export safety, tariffs, automatic policies, reserve protection, and power transaction ledger.
- Phase 6: live balance read model and correct settlement of electricity transactions and expansion purchases.
- Phase 8: compact always-visible status HUD that works on mobile without covering the canvas; accessible Power House management screen.
- Phase 7/10: expansion prerequisites and tier progression.
- Phase 9: save/load of factory expansion tier and capacity.

## Factory management and finance design lock

- Factory Management is the site headquarters for plot overview, expansion, operational reports, and finance summaries.
- The persistent Factory Workspace HUD shows current credits and power consumption, with generation, grid flow, and battery details where space permits.
- Plot expansion is an atomic, paid, progression-gated purchase that preserves all existing nodes, links, positions, settings, inventories, and jobs.
- The Finance / Market system owns the authoritative account and append-only transaction ledger. Sales, purchases, electricity imports/exports, research, construction, and expansion all settle through it.
- Power is measured in MW; energy imported/exported and billed is measured in MWh over the explicit simulation tick duration.

Acceptance coverage:
- Finance: exact arithmetic, insufficient-funds atomicity, idempotent settlement, ledger reconciliation, protected inventory, and save/reload consistency.
- Power trading: tariff × MWh settlement, grid limits, demand protection, battery reserve protection, and anti-oscillation policies.
- Factory Management: live overview metrics, compact HUD behavior, expansion purchase validation, preservation guarantees, and persistence.
