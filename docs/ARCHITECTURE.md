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


## Electrical distribution network

Electrical links are represented by node connections with `resourceId: "electricity"`. They are separate from material-transfer links and are rendered as blue dashed cables. Electrical links form isolated grid components; generation, battery dispatch, consumption and imports are resolved within each connected component.

- All production and logistics machines expose a low-voltage (0.4 kV) power input.
- Generators and renewable plants expose 11 kV power output.
- Substations pass 11 kV through and impose a configurable grid throughput rating.
- Transformers default to 11 kV input and 0.4 kV output, enforcing voltage matching at cable endpoints.
- Batteries connect at 0.4 kV and share dispatch only with their connected electrical grid.
- Cable links have a 25 MW default rating (limited by endpoint port ratings); each cable adds 1% transmission loss, capped at 25% per connected grid.
- Transformer/substation throughput and cable ratings cap usable grid power. Disconnected machines cannot draw from another electrical island.
- A grid import can cover a deficit only when the consumer belongs to a connected electrical component with available throughput.
