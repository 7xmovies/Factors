# NODEWORKS architecture

## Runtime boundaries

1. **Presentation** — React screens, panels, menus and responsive controls.
2. **Workspace renderer** — PixiJS scene for the infinite node canvas, nodes, ports, wires and effects.
3. **Graph engine** — Pure TypeScript graph model, connection validation, traversal and cycle analysis.
4. **Simulation engine** — Fixed-step resource, recipe, energy, logistics and economy simulation. No React or renderer dependencies.
5. **Content database** — Versioned data definitions for industries, resources, machines, recipes, technologies and contracts.
6. **Persistence** — Versioned local save snapshots in IndexedDB; cloud sync is optional and later.

## Core invariants

- Resources are conserved during transfers.
- A transfer cannot exceed source inventory, destination capacity or port throughput.
- Recipe inputs are reserved atomically before a production cycle begins.
- A blocked downstream node applies backpressure; it does not destroy output.
- Simulation time is independent of render frame rate.
- Content IDs are stable and never derived from display names.
- Save files include a schema version and support migrations.

## Content model

Industries reference resource IDs. Recipes reference machine and resource IDs. Machines define ports, throughput, energy demand and supported recipe IDs. This lets content expand without changing simulation algorithms.

## Planned milestones

- M0: Repository and application foundation.
- M1: Interactive workspace, node library, movable nodes, ports, wires, pan/zoom and inspector.
- M2: Deterministic fixed-step resource simulation, machine inventories, recipe processing, transfers, and production feedback (starter implementation).
- M3: Validated production links, multi-industry recipe selection, shared power allocation, configurable storage throughput/capacity and optional goods sales.
- M4: Research, contracts, idle progression and save system.
- M5: Capacitor Android packaging and device testing.
