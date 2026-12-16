import type { RecipeDefinition } from "../game/recipe";

export const STARTER_RECIPES: RecipeDefinition[] = [
  {
    id: "iron_smelting",
    name: "Iron smelting",
    industryId: "metallurgy",
    machineId: "basic_furnace",
    durationSeconds: 10,
    inputs: [{ resourceId: "iron_ore", amount: 3 }, { resourceId: "coal", amount: 1 }],
    outputs: [{ resourceId: "iron_ingot", amount: 2 }],
    energyPerCycle: 18,
  },
  {
    id: "copper_refining",
    name: "Copper refining",
    industryId: "metallurgy",
    machineId: "copper_smelter",
    durationSeconds: 12,
    inputs: [{ resourceId: "copper_ore", amount: 3 }, { resourceId: "coal", amount: 1 }],
    outputs: [{ resourceId: "copper_ingot", amount: 2 }],
    energyPerCycle: 20,
  },
  {
    id: "polymer_compounding",
    name: "Polymer compounding",
    industryId: "chemicals",
    machineId: "polymer_reactor",
    durationSeconds: 15,
    inputs: [{ resourceId: "chemical_feedstock", amount: 2 }],
    outputs: [{ resourceId: "polymer_resin", amount: 2 }],
    energyPerCycle: 24,
  },
  {
    id: "circuit_assembly",
    name: "Circuit assembly",
    industryId: "electronics",
    machineId: "circuit_assembler",
    durationSeconds: 20,
    inputs: [{ resourceId: "copper_ingot", amount: 1 }, { resourceId: "silicon", amount: 1 }],
    outputs: [{ resourceId: "circuit_board", amount: 1 }],
    energyPerCycle: 30,
  },
];
