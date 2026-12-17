# NODEWORKS

**Build an industrial empire, one connection at a time.**

NODEWORKS is an original modern-industrial network management simulator. Build connected production systems, manage electricity and logistics, trade resources, research technologies, fulfill contracts, and expand from a small industrial site into a global manufacturing network.

## Locked design direction
- Difficulty: **Balanced**
- Economy: **Hybrid** — stable base prices with bounded supply-and-demand fluctuations.
- Progression: **Hybrid** — player levels, research, story missions, and milestone achievements.
- Workspace: Factory node canvas is the main gameplay surface; Power House is a separate canvas.
- Starting power: Solar is the first available source; the player places and connects it manually.
- Core loop: Explore → Build → Connect → Configure → Operate → Trade → Research → Expand → Optimize.

## Design documents
- [Complete Game Design](docs/GAME_DESIGN.md)
- [Content and Production Specification](docs/CONTENT_SPEC.md)
- [Systems and Technical Architecture](docs/SYSTEMS_SPEC.md)
- [Factory Management Specification](docs/FACTORY_MANAGEMENT.md)
- [Finance and Market Specification](docs/ECONOMY_SPEC.md)
- [Development Roadmap](docs/ROADMAP.md)

## Repository status
This is a **design-first reset**. The previous application implementation, assets, and workflows have been removed from the current `main` tree so the game can be rebuilt against an agreed specification. The previous Git history remains available. No playable application or deployment workflow is included yet.

## Non-negotiable principles
1. Every product has a traceable production chain.
2. Machines have explicit ports, capacity, costs, and power requirements.
3. No unexplained resource creation or loss.
4. Power generation, storage, imports, exports, and consumption balance.
5. Raw sales are viable early; value-added manufacturing offers better opportunities.
6. Progression rewards industrial breadth, not repetitive grinding.
7. The game is touch-friendly and canvas-first.
8. Content is data-driven; simulation is independent of UI.
