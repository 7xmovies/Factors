# NODEWORKS — Power House and Electricity Dispatch

## Power units
- Instantaneous generation, demand, charging, discharging, import and export are measured in MW.
- Accumulated energy is measured in MWh.
- Grid transaction values are calculated as MWh multiplied by the configured tariff in credits per MWh.
- The simulation caps a single tick at 60 seconds.

## Generation
- Solar Array (solar_panel): 2 MW per enabled machine.
- Solar Farm (solar_farm): 5 MW per enabled machine.
- Wind Turbine (wind_turbine): 3 MW per enabled machine in this first deterministic model.
- Disabled generation nodes contribute zero output.
- Fuel generators are intentionally deferred until fuel inventory and consumption rules are implemented.

## Battery system
- Each enabled Battery Bank stores up to 20 MWh.
- Charge and discharge power are limited to 5 MW per bank.
- Charge/discharge round-trip efficiency is represented as 90% on each energy transfer.
- The player chooses a reserve percentage; dispatch cannot discharge below it.
- Batteries charge from renewable surplus only. Grid imports are not used to charge batteries in this milestone.

## Dispatch order
1. Calculate available solar and wind generation.
2. Calculate the full power demand of enabled factory machines. Recipe machines reserve the maximum power demand of their available recipes, preventing a recipe from starting on a lower temporary demand.
3. Discharge batteries above the reserve threshold to cover the deficit.
4. Import from the utility grid if import is enabled, up to its configured MW limit.
5. Allocate supply to factory machines in graph insertion order. A machine receives power only when its full demand can be met; unpowered machines do not extract or process.
6. Charge batteries from renewable surplus.
7. Export remaining surplus if export is enabled and the factory is not importing during that tick.

## Starter utility tariffs
- Import: 120 credits/MWh.
- Export: 60 credits/MWh.
- Import limit: 20 MW.
- Export limit: 10 MW.
- Grid import and export are disabled by default and require explicit player opt-in.

## Runtime accounting
The power runtime tracks generation, demand, served demand, shortage, battery charge/discharge, battery energy by bank, imported/exported energy, cumulative electricity cost and cumulative export revenue. This is currently session runtime state, not yet connected to the economy ledger or save system.

## UI
The separate Power House view shows live electrical balance, grid controls, tariffs, battery reserve and state of charge. The global HUD shows current generated power. The Factory simulation uses the dispatch result to gate each production machine.

## Not included yet
Fuel generator fuel burn, time-of-day solar curves, weather variability, regional grid outages, electrical cable topology, substations/transformers, priority editing, and persistent energy ledger settlement are later extensions. The first release uses deterministic generation and a shared factory-wide electrical bus.

## Power House node topology
- Power House is a second, independent node workspace. Production machines remain on the Factory canvas; power equipment is installed only in the Power House.
- The electrical workspace provides Grid Import, Power Bus, Factory Grid and Grid Export system nodes.
- Generator output must be connected to the Power Bus, and the Power Bus must be connected to the Factory Grid before that generator contributes to dispatch.
- Battery Banks expose a charge input and discharge output. Connect the Power Bus output to the battery input to charge, and connect the battery output back to the Power Bus input to discharge.
- Grid Import connects from its output to the Power Bus input. Grid Export connects from the Power Bus output to its input. The existing import/export switches and tariffs still control whether transactions occur.
- The current network graph is session-only. Saving and loading power topology is deferred to the save-system milestone.
