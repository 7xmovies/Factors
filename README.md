# NODEWORKS

**Build an industrial empire, one connection at a time.**

NODEWORKS is an original modern-industrial network management simulator. Build connected production systems, manage electricity and logistics, trade resources, research technologies, fulfill contracts, and expand from a small industrial site into a global manufacturing network.

## Current status

**Phase 1 — Application Foundation and Phase 2 — Content Schema are complete. Phase 3 — Graph Engine is in progress.** The React + TypeScript + Vite shell has a mobile-friendly factory workspace, separate Power House and Factory Management views, and a data-backed machine library. The content registry contains 49 resources/products, 77 machines/infrastructure definitions, 27 recipes, 9 technologies, 5 chapter missions, a 30-level progression curve and economy rules. Validators check IDs, references, typed recipe ports, dependency cycles, unlock consistency, progression and economy invariants. The typed graph engine now supports machine placement, typed resource connections, explicit resource selection for multi-resource ports, transfer-capacity checks, touch/pointer node dragging, pause/resume, deletion with edge cleanup, and a shared graph store across Factory, Power House and Factory Management. See `docs/GRAPH_ENGINE.md` for its data model and invariants. Production simulation, research execution, market transactions and power dispatch are not connected yet. Visible balance and power values remain prototype display values.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Quality checks:

```bash
npm run typecheck
npm test
npm run build
```

## Workspace direction

- Factory node canvas is the main gameplay surface.
- Machine library is collapsible; inspector is not permanently open.
- Power House is the central factory electricity management office.
- Factory Management owns plot overview and expansion.
- Compact status strip keeps balance and current power consumption visible.
- Simulation, economy, progression, and persistence will be implemented as separate domain systems.

## Design documents

- [Complete Game Design](docs/GAME_DESIGN.md)
- [Content and Production Specification](docs/CONTENT_SPEC.md)
- [Systems and Technical Architecture](docs/SYSTEMS_SPEC.md)
- [Factory Management Specification](docs/FACTORY_MANAGEMENT.md)
- [Finance and Market Specification](docs/ECONOMY_SPEC.md)
- [Development Roadmap](docs/ROADMAP.md)
