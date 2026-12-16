# Content authoring

Keep game content data-driven. Use stable lowercase IDs with underscores.

## Resource fields

- `id`: stable identifier
- `name`: player-facing label
- `category`: broad resource class
- `unit`: display unit
- `description`: short player-facing explanation

## Recipe fields

- `id`, `name`, `industryId`, `machineId`
- `durationSeconds`
- `inputs[]` and `outputs[]` as resource ID + amount pairs
- `energyPerCycle`
- optional `unlockTechnologyId`

A recipe may consume multiple resources and produce multiple outputs. Avoid special-case code for individual industries.

## Technology fields

Technology definitions live in `src/content/technologies.ts` and use:

- `id`: stable lowercase technology ID
- `industryId`: progression branch / industry label
- `cost`: research points required
- `requires[]`: prerequisite technology IDs
- `unlockRecipes[]` and `unlockMachines[]`: content made available by completion
- `productionBonusPercent` and `powerEfficiencyPercent`: cumulative global factory bonuses

Research points are earned from simulation ticks that produce material. Keep prerequisites acyclic and make every unlock reference an existing recipe or machine ID.
