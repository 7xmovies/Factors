# NODEWORKS — Complete Game Design

**Version:** 1.0 baseline  
**Chosen settings:** Balanced difficulty · Hybrid economy · Hybrid progression

## 1. High concept and story

The world is rebuilding its industrial supply chains after energy shortages, resource scarcity, and outdated infrastructure disrupted manufacturing. You are the founder of **NODEWORKS Industries**, given control of an abandoned industrial site with limited capital, a basic extraction permit, and access to starter technology.

Your mission is to transform this empty site into a connected industrial empire. The story is delivered through chapter missions, contracts, permits, technology milestones, and new industrial regions—not long mandatory dialogue.

**Player fantasy:** start with an empty site and become the operator of a global industrial network.

## 2. Story chapters

| Chapter | Name | Main objective |
|---:|---|---|
| 1 | First Light | Restore electricity and bring the site online. |
| 2 | Raw Foundations | Establish extraction and sell raw materials. |
| 3 | Industrial Age | Process ores and establish metallurgy. |
| 4 | Connected World | Build multi-stage production and logistics. |
| 5 | Power Revolution | Expand generation, storage, and grid infrastructure. |
| 6 | Digital Industry | Enter silicon, electronics, and semiconductors. |
| 7 | Automation Era | Manufacture motors, machinery, and robotics. |
| 8 | Global Network | Operate multiple districts and fulfill major contracts. |
| 9 | Advanced Civilization | Produce advanced materials and high-value technology. |
| 10 | Industrial Empire | Complete the final network challenge. |

## 3. Main gameplay loop

1. Explore resources, markets, contracts, and expansion regions.
2. Build extraction, processing, storage, logistics, and power equipment.
3. Connect typed material, liquid, gas, fuel, and electricity ports.
4. Configure recipes, priorities, capacities, sale rules, and automation.
5. Operate the simulation and diagnose bottlenecks.
6. Trade goods, buy missing inputs, and fulfill contracts.
7. Research processes, machines, and efficiency upgrades.
8. Expand factory capacity and enter new regions.
9. Optimize margins, energy use, throughput, and reliability.

## 4. Workspace design

### Factory Workspace
The node canvas is the primary gameplay surface. It contains extraction, production, storage, material handling, and manufacturing. The machine library is collapsible. The inspector stays closed until explicitly requested. Support touch placement, dragging, connection drawing, pan, zoom, select, configure, duplicate, and delete.

### Power House
A separate canvas for solar, wind, fuel generators, batteries, substations, transformers, and grid interfaces. It interacts with the factory through explicit electricity links and supported fuel links. Power equipment must not be silently treated as ordinary production machines.

### Economy, Market, Research, Contracts
Market supports manual and bulk buy/sell, per-resource automatic sale rules, reserves, and market prices. Research is separate from player level. Contracts display goods, quantities, deadlines, rewards, and penalties.

### Mobile
Canvas-first, landscape preferred for dense workspace use, usable portrait menus, large touch targets, tap-to-connect, pinch zoom, and slide-out panels. The inspector and library must not permanently consume canvas space. Preserve desktop layout on wider screens.

## 5. Industrial sectors

1. **Mining and Extraction:** iron, copper, coal, bauxite, quartz, gold, lithium, limestone, rare earth ore, crude oil, natural gas, water.
2. **Metallurgy:** iron, steel, copper, aluminium, alloys, sheets, rods, castings, precision components.
3. **Petrochemicals and Chemicals:** refined fuels, chemical feedstock, polymers, plastics, synthetic rubber, fertilizer, industrial gases, specialty chemicals.
4. **Electronics and Semiconductors:** purified silicon, wafers, circuit boards, processors, sensors, control units.
5. **Advanced Manufacturing:** motors, batteries, machinery, vehicles, robotics, automation systems.
6. **Advanced Materials and Aerospace:** composites, high-performance alloys, advanced batteries, navigation equipment, aerospace components, satellite systems.

Long-term content targets: 10+ sectors, 60+ raw materials, 150+ intermediates, 100+ finished products, 100+ machines, 500+ recipes, and 100+ technologies. These are expansion targets, not launch requirements.

## 6. Levels and progression

Player level unlocks equipment, regions, and contracts. Research separately unlocks specialist technology. Missions and milestone achievements prevent endgame access through repetitive grinding.

| Level | Milestone | Main unlocks |
|---:|---|---|
| 1 | First Light | Basic industry, solar, starter factory, storage |
| 2 | First Extraction | Iron extractor, water pump, crusher |
| 3 | First Processing | Ore washer, smelter |
| 4 | Resource Expansion | Copper mine, coal mine |
| 5 | Steel Industry | Steel furnace and steel recipes |
| 6 | Factory Expansion | Additional factory capacity |
| 7 | Metal Products | Rolling mill, rod mill |
| 8 | Aluminium Industry | Bauxite mine, aluminium refinery |
| 9 | Foundry Operations | Foundry, quartz extraction |
| 10 | Petroleum Access | Oil pump, oil refinery |
| 11 | Chemical Industry | Chemical reactor |
| 12 | Gas and Gold | Gas well, gas processor, gold mine |
| 13 | Polymer Industry | Polymer plant |
| 14 | Advanced Materials | Alloy furnace, rubber plant |
| 15 | Energy Expansion | Lithium mine, gas separation |
| 16 | Electric Drives | Motor assembly |
| 17 | Precision Components | Wafer fabricator, precision machine shop |
| 18 | Circuit Industry | Circuit assembly |
| 19 | Energy Storage | Battery factory, advanced chemicals |
| 20 | Industrial Automation | Machinery assembly, rare-earth mining |
| 21 | Semiconductor Industry | Semiconductor fabrication |
| 22 | Smart Components | Sensors, control units |
| 23 | Vehicle Industry | Vehicle assembly |
| 24 | Robotics | Robotics assembly |
| 25 | Global Contracts | Large-scale supply contracts |
| 26 | Advanced Materials | High-performance alloys, composites |
| 27 | Aerospace Supply | Aerospace material chains |
| 28 | Aerospace Manufacturing | Aerospace assembly |
| 29 | Industrial Network | Large interconnected networks |
| 30 | Industrial Empire | Endgame contracts and unrestricted expansion |

XP comes from production orders, meaningful sales, contracts, recipe discoveries, technology unlocks, chapter completion, and factory expansion. Apply diminishing returns to repetitive low-value actions.

Milestone gates: L5 produce and sell steel; L10 complete petroleum processing; L15 establish two independent power sources; L20 manufacture an advanced component; L25 complete a major contract; L30 complete the final industrial-network challenge. Exact XP thresholds remain to be balanced through playtesting.

## 7. Economy and market

**Chosen model: Hybrid.** Every product has a stable base price. Realized prices fluctuate within controlled bounds based on demand, supply, player sales, and regional conditions.

Starting position (provisional): ₡10,000; 0 MW generated until the player places solar; Basic Industry and Solar Generation unlocked; one small industrial plot; basic extraction permit and starter market.

### Illustrative base sale prices

| Product | Price |
|---|---:|
| Iron ore | ₡8/unit |
| Copper ore | ₡12/unit |
| Coal | ₡6/unit |
| Bauxite | ₡9/unit |
| Quartz | ₡10/unit |
| Crude oil | ₡18/unit |
| Natural gas | ₡15/unit |
| Iron ingot | ₡28/unit |
| Steel | ₡45/unit |
| Copper ingot | ₡38/unit |
| Aluminium | ₡42/unit |
| Polymer resin | ₡55/unit |
| Circuit board | ₡180/unit |
| Electric motor | ₡250/unit |
| Processor | ₡800/unit |

These are balancing placeholders. Final values must account for input opportunity cost, yield, cycle time, machine investment, maintenance, energy, logistics, and demand.

Market actions: buy missing inputs and fuel; manually or automatically sell raw, intermediate, and finished goods; bulk sell; protect production stock with minimum reserves; set per-resource rates and optional price thresholds; fulfill fixed-price, timed, volume, and recurring contracts.

Ledger categories: construction, maintenance, fuel, electricity, materials, imports, sales, contract rewards, expansion, research fees, and penalties.

Bankruptcy protection: controlled emergency credit with a limit, fee/interest, repayment rules, and borrowing restrictions so one mistake does not permanently brick a save.

Balancing principles:
- Raw sales are viable early.
- Processing usually increases value but does not guarantee profit.
- Finished goods have higher potential margins but require more capital, time, and energy.
- Buying inputs is convenient but generally less profitable than a reliable supply chain.
- Price changes are bounded and visible.
- Contracts must be achievable with accessible resources and throughput.

## 8. Power management

Solar is the first available power source. The player manually places a solar farm in the Power House and connects it to consumers. Nothing is auto-placed.

### Generation
| Source | Fuel | Behavior |
|---|---|---|
| Solar farm | None | Renewable, daylight-dependent |
| Wind turbine | None | Renewable, variable wind |
| Coal generator | Coal | Dispatchable |
| Gas generator | Natural gas | Flexible dispatchable |
| External grid | Credits | Import within contracted capacity |

### Batteries
Each battery defines MWh capacity, MW charge rate, MW discharge rate, charge/discharge efficiency, minimum reserve, target state of charge, and priorities. A 100 MWh battery limited to 10 MW discharge cannot deliver more than 10 MW at a time.

### Import and export
Imports have a maximum capacity, tariff, optional automatic deficit behavior, affordability check, and expense ledger entry. Exports have enable/disable, maximum capacity, sale price, reserve protection, and revenue ledger entry.

### Dispatch sequence
1. Calculate available solar and wind.
2. Dispatch enabled fuel generators according to priority, capacity, and fuel.
3. Supply connected machine demand by priority.
4. Discharge batteries within reserve and rate limits.
5. Import within grid capacity and affordability.
6. Shed lower-priority loads if a deficit remains.
7. Charge batteries from surplus within target and rate limits.
8. Export remaining surplus within export limits.

The final implementation must define deterministic generator/consumer allocation and document it.

Grid rules: each connected electrical component is a separate grid island; disconnected grids cannot share power; cables have throughput limits; substations and transformers manage distribution; losses are applied consistently; unpowered machines stop; priority and power-saving states explain which loads are paused.

## 9. Research

Research branches: Extraction, Metallurgy, Chemistry, Electronics, Energy, Automation, Logistics, Industrial Science. Research points come from productive operations, discoveries, research contracts, and chapter missions. Technologies have costs, prerequisites, stable IDs, and explicit unlock effects. Upgrades improve speed, input efficiency, yield, power efficiency, storage, throughput, and maintenance; they do not bypass production chains.

## 10. Missions, contracts, regions

Story missions teach mechanics and unlock chapters. Production contracts specify delivery goods, quantity, deadline, reward, and failure behavior. Industrial challenges include no-grid-import operation, maintaining battery reserve, producing steel within a coal budget, and completing chains without buying intermediates. Rewards may include credits, XP, research, reputation, permits, and upgrades.

| Region | Specialization | Target access |
|---|---|---:|
| Starter Industrial Zone | Basic mining and manufacturing | L1 |
| Mining Valley | Ores and minerals | L4 |
| Energy District | Large-scale energy | L8 |
| Chemical Park | Petroleum and chemicals | L10 |
| Metalworks District | Advanced metallurgy | L14 |
| Technology Park | Electronics and semiconductors | L18 |
| Automation City | Robotics and machinery | L23 |
| Aerospace Complex | Advanced manufacturing | L28 |

## 11. Optional depth after core stability
Pollution and waste treatment; equipment wear; product quality; depleting deposits and exploration; regional supply/demand; reputation; automated schedules; bottleneck analytics; configurable disruption events.

## 12. Non-negotiable rules
1. No free resource creation or unexplained loss.
2. Reserve all recipe inputs atomically.
3. Do not complete recipes without output capacity.
4. Respect transfer throughput and backpressure.
5. Machines requiring power cannot run without it.
6. Fuel generators consume fuel according to actual output.
7. Every financial action is ledgered.
8. Progression cannot be farmed through trivial exploits.
9. Inspector and library are never forced permanently open.
10. Simulation is independent of rendering frame rate.
11. Unlocks are enforced by game logic, not UI alone.
12. Saves are versioned and recoverable.

## 13. Factory Power Office and always-visible status display

The **Power House is the factory's central power management office**, not merely a room for placing generators. It is the authoritative place to monitor and control the factory-wide electricity network.

The Power House must provide:
- Generation, consumption, available capacity, battery charge/discharge, grid import/export, and unserved demand.
- Manual and automatic grid imports when the factory has a power deficit.
- Manual and automatic exports when generation exceeds demand and configured battery/reserve targets are satisfied.
- Import tariff, export tariff, grid import/export capacity, affordability, and transaction history.
- Generator dispatch priorities, machine load priorities, battery reserve/target settings, and power-saving controls.
- A clear financial record of every electricity purchase and sale.

**Power safety rule:** factory demand and configured reserve must be protected before electricity is exported. Export is limited by grid capacity and must never silently cause avoidable machine outages. The player can choose whether surplus is stored, exported, or curtailed.

### Persistent factory status display

A compact status strip remains visible while using the Factory Workspace. It is a small operational HUD, not a permanently open inspector or large dashboard. It displays:
- Current available credit balance.
- Current factory power consumption (MW).
- Current power generation (MW).
- Grid import/export status and battery state when space permits.

The status display updates from live simulation/economy state, uses clear units, and can be tapped to open the relevant detailed screen. On narrow mobile screens it may collapse secondary metrics, but balance and current consumption remain readily accessible. It must not cover the node canvas or obstruct touch interactions.

## 14. Factory plot expansion and space upgrades

The player starts with a small industrial plot and can purchase factory expansions to gain more buildable space. Expansion is a meaningful economic and progression decision, not an unlimited free canvas resize.

- The factory overview shows current plot size, used space, available space, next expansion size, cost, and unlock requirements.
- Expansions are purchased with credits and may require player level, permits, milestones, or regional access.
- Each purchase increases the buildable area/capacity while preserving all existing machine positions, connections, and saved layouts.
- Expansion costs rise across tiers and should be balanced against the value of additional production capacity.
- A player must be warned before an expansion if any special placement or boundary rules could affect existing layouts. Normal expansion must never delete or move existing machines.
- Expansion is separate from machine upgrades: plot expansion gives more room; machine upgrades improve individual equipment.

The expansion office or factory management screen is the place to inspect and purchase plot upgrades. Do not force a permanent panel onto the main canvas.

