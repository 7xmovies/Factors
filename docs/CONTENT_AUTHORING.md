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
