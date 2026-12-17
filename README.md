# NODEWORKS

**Build an industrial empire, one connection at a time.**

NODEWORKS is an original modern-industrial network management simulator. Build connected production systems, manage electricity and logistics, trade resources, research technologies, fulfill contracts, and expand from a small industrial site into a global manufacturing network.

## Current status

**Phase 1 — Application Foundation is complete; Phase 2 — Content Schema is in progress.** The React + TypeScript + Vite shell has a mobile-friendly factory workspace, separate Power House and Factory Management views, and a data-backed machine library. Typed resource, machine, port, and recipe definitions live under `src/content/`; a catalogue validator checks IDs, references, and core data constraints. Production simulation, machine placement, and finance are not connected yet. The visible balance and power values remain prototype display values.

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
