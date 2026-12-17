# NODEWORKS — Content and Production Specification

**Status:** Initial baseline. Machine levels, recipe values, and prices are provisional pending balance tests.

## 1. Resource catalogue

### Raw resources
| ID | Display name | Class |
|---|---|---|
| iron_ore | Iron Ore | Ore |
| copper_ore | Copper Ore | Ore |
| coal | Coal | Fuel/mineral |
| bauxite | Bauxite | Ore |
| quartz | Quartz | Mineral |
| gold_ore | Gold Ore | Ore |
| lithium_ore | Lithium Ore | Ore |
| limestone | Limestone | Mineral |
| rare_earth_ore | Rare Earth Ore | Ore |
| crude_oil | Crude Oil | Liquid |
| natural_gas | Natural Gas | Gas |
| water | Water | Utility |
| sulfur | Sulfur | Mineral/by-product |
| salt | Salt | Mineral |
| uranium_ore | Uranium Ore | Ore |
| oxygen | Oxygen | Industrial gas |
| nitrogen | Nitrogen | Industrial gas |

### Processed products
- Metals: iron_ingot, steel, copper_ingot, aluminium, gold, refined_lithium, alloy.
- Metal forms: metal_sheet, metal_rod, cast_component, precision_part, gear.
- Petroleum: refined_fuel, chemical_feedstock, industrial_gas.
- Chemicals: polymer_resin, plastic, synthetic_rubber, fertilizer, specialty_chemical.
- Silicon: silicon, silicon_ingot, silicon_wafer.
- Electronics: circuit_board, processor, sensor, control_unit.
- Energy products: battery_cell, battery_pack.
- Manufacturing: electric_motor, industrial_machine, vehicle, robot.
- Advanced: composite_material, high_performance_alloy, aerospace_component, satellite_system.

Every resource must define physical form (solid/liquid/gas/utility), category, storage behavior, market properties, and allowed production/sale behavior.

## 2. Machine catalogue

Unlock levels are target milestones.

### Extraction
| ID | Machine | Output | Level |
|---|---|---|---:|
| iron_extractor | Iron Ore Extractor | iron_ore | 2 |
| copper_mine | Copper Mine | copper_ore | 4 |
| coal_mine | Coal Mine | coal | 4 |
| bauxite_mine | Bauxite Mine | bauxite | 7 |
| quartz_extractor | Quartz Extractor | quartz | 9 |
| oil_pump | Oil Pump | crude_oil | 10 |
| gas_well | Gas Well | natural_gas | 12 |
| gold_mine | Gold Mine | gold_ore | 12 |
| water_pump | Water Pump | water | 2 |
| limestone_quarry | Limestone Quarry | limestone | 8 |
| lithium_mine | Lithium Mine | lithium_ore | 15 |
| rare_earth_mine | Rare Earth Mine | rare_earth_ore | 20 |

### Processing and metallurgy
| ID | Machine | Function | Level |
|---|---|---|---:|
| crusher | Crusher | Ore preparation | 2 |
| ore_washer | Ore Washer | Ore purification | 3 |
| smelter | Smelter | Ore-to-metal | 3 |
| steel_furnace | Steel Furnace | Steel | 5 |
| rolling_mill | Rolling Mill | Metal sheets | 7 |
| rod_mill | Rod Mill | Metal rods | 7 |
| aluminium_refinery | Aluminium Refinery | Aluminium | 8 |
| foundry | Foundry | Cast components | 9 |
| alloy_furnace | Alloy Furnace | Advanced alloys | 14 |
| precision_shop | Precision Machine Shop | Precision parts | 17 |

### Chemicals and petroleum
| ID | Machine | Function | Level |
|---|---|---|---:|
| oil_refinery | Oil Refinery | Crude processing | 10 |
| chemical_reactor | Chemical Reactor | Chemicals | 11 |
| fertilizer_plant | Fertilizer Plant | Fertilizer | 12 |
| gas_processor | Gas Processor | Gas processing | 12 |
| polymer_plant | Polymer Plant | Polymer resin | 13 |
| rubber_plant | Rubber Plant | Synthetic rubber | 14 |
| gas_separator | Gas Separator | Industrial gases | 15 |
| advanced_chemical_plant | Advanced Chemical Plant | Specialty chemicals | 19 |

### Electronics and manufacturing
| ID | Machine | Function | Level |
|---|---|---|---:|
| silicon_refinery | Silicon Refinery | Silicon purification | 14 |
| wafer_fabricator | Wafer Fabricator | Silicon wafers | 17 |
| circuit_assembly | Circuit Assembly Line | Circuit boards | 18 |
| battery_factory | Battery Factory | Battery packs | 19 |
| machinery_assembly | Machinery Assembly | Industrial machinery | 20 |
| semiconductor_fab | Semiconductor Fabricator | Chips/processors | 21 |
| sensor_factory | Sensor Factory | Sensors | 22 |
| vehicle_assembly | Vehicle Assembly | Vehicles | 23 |
| robotics_assembly | Robotics Assembly | Robots | 24 |
| aerospace_assembly | Aerospace Assembly | Aerospace components | 28 |

### Storage and logistics
Storage silo (bulk); warehouse (general); liquid tank; gas tank; conveyor (solids); pipeline (liquids/gases); pump; sorter; distributor; merger; buffer; loading terminal; freight hub.

### Power House
Solar farm; wind turbine; coal generator; gas generator; battery bank; substation; transformer; grid import connection; grid export connection; power controller; smart grid controller.

### Support
Research laboratory; maintenance workshop; quality-control station; market terminal; contract terminal; upgrade station; factory expansion office; research data centre; environmental treatment plant; waste recycler.

## 3. Starter recipe catalogue

| Recipe | Machine | Inputs | Outputs | Duration | Power |
|---|---|---|---|---:|---:|
| iron_smelting | Smelter | 3 iron_ore + 1 coal | 2 iron_ingot | 5s | 4 MW |
| copper_smelting | Smelter | 3 copper_ore + 1 coal | 2 copper_ingot | 5s | 4 MW |
| aluminium_refining | Aluminium Refinery | 3 bauxite + 1 coal | 2 aluminium | 6s | 5 MW |
| silicon_refining | Silicon Refinery | 3 quartz + 1 coal | 2 silicon | 7s | 6 MW |
| steelmaking | Steel Furnace | 2 iron_ingot + 1 coal | 2 steel | 6s | 5 MW |
| chemical_refining | Chemical Reactor | 2 crude_oil + 1 water | 2 chemical_feedstock | 5s | 4 MW |
| polymer_compounding | Polymer Plant | 2 chemical_feedstock | 2 polymer_resin | 6s | 5 MW |
| motor_assembly | Motor Assembly | 1 iron_ingot + 1 chemical_feedstock | 1 electric_motor | 8s | 4 MW |
| circuit_assembly | Circuit Assembly | 1 copper_ingot + 1 silicon | 1 circuit_board | 8s | 6 MW |

These are seed examples only. Add intermediate stages and validate all inputs, by-products, durations, power costs, and unlock dependencies.

## 4. Example production chains

### Steel
1. Extract iron ore.
2. Crush ore.
3. Wash and purify ore.
4. Smelt iron.
5. Prepare coal.
6. Produce steel in a steel furnace.
7. Store steel.
8. Sell steel or send it downstream.

### Semiconductor
1. Extract quartz.
2. Crush and purify quartz.
3. Refine silicon.
4. Produce high-purity silicon.
5. Grow silicon ingots.
6. Slice wafers.
7. Polish wafers.
8. Apply photolithography.
9. Etch and deposit layers.
10. Dope and fabricate circuits.
11. Test chips.
12. Package semiconductors.
13. Store and sell or use in advanced manufacturing.

Advanced products should need roughly 8–15 meaningful stages. Do not add meaningless rename-only steps.

## 5. Data contracts

### Resource
Stable ID, display name, description, category, physical form, storage behavior, base market price, market category, buy/sell/extraction/production flags, optional handling tags.

### Machine
Stable ID and kind, name, sector, description, level/technology/mission gates, construction and maintenance costs, typed input/output ports, recipe or generation behavior, power demand/output, buffer capacities, transfer limits, upgrade slots, status rules.

### Recipe
Stable ID, machine kind, exact input quantities, output quantities, duration, power demand, unlock gates, by-products, waste, quality effects, efficiency modifiers.

### Validation
Reject duplicate IDs, unknown resource references, invalid quantities, missing machine references, unreachable inputs without a purchase or extraction source, circular recipes without an external input, impossible unlock dependencies, and economically impossible chains.


## 6. Implemented data registry (Phase 2)

The current TypeScript registry is split into focused data modules under `src/content/` and is validated at import time.

| Dataset | Current coverage |
|---|---:|
| Resources and products | 49 |
| Machines and infrastructure | 77 |
| Production recipes | 27 |
| Technology definitions | 9 |
| Chapter missions | 5 |
| Player progression levels | 30 |

### Implemented content families
- Resources: extraction ores, fuels, industrial minerals, process water, gases, refined metals, petroleum and chemical products, polymers, silicon materials, electronics, energy-storage products, machinery, vehicles, robotics and aerospace components.
- Machines: extraction, mineral processing, metallurgy, chemicals, electronics, manufacturing, storage, logistics, power generation and grid control, research, market, maintenance, quality, expansion and environmental support.
- Recipes: starter smelting and chemical routes plus metal forming, casting, alloying, petroleum refining, polymers, silicon crystal and wafer processing, processors, sensors, batteries, machinery, vehicles, robots and aerospace components.
- Technology: prerequisite-linked research branches with machine unlock references.
- Missions: chapter objectives, prerequisites, credit/experience rewards and technology rewards.
- Progression: 30 ordered level thresholds and repeat-action diminishing-return settings.
- Economy: integer-credit policy, bounded hybrid market movement, transaction categories, MWh-based electricity settlement, protected reserves and explicit opt-in auto-sale.

### Validation guarantees
- Unique resource, machine, port, recipe, technology and mission IDs.
- Resource forms must match machine port forms.
- Every recipe input and output must be accepted by a matching machine port.
- Every recipe must be registered by its machine; every machine recipe reference must resolve.
- Recipe inputs must be reachable from a purchasable/extractable source through a chain of recipes; circular-only sources do not satisfy reachability.
- Technology and mission references must resolve; prerequisite graphs must be acyclic.
- Technology unlock levels cannot be later than the machine level they unlock.
- Level thresholds must be sequential and strictly increasing.
- Economy safety invariants and anti-farming bounds are checked.

All current prices, build costs, research costs, processing times and unlock levels remain balance-tuning baselines, not final values. Content definitions do not yet execute production, research, contracts, market transactions or power dispatch; those systems arrive in their respective engine phases.
