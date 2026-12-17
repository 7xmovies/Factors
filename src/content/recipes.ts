import type { RecipeDefinition } from "./types";

export const recipes: RecipeDefinition[] = [
  { id: "iron_smelting", name: "Iron Smelting", machineId: "smelter", inputs: [{ resourceId: "iron_ore", amount: 3 }, { resourceId: "coal", amount: 1 }], outputs: [{ resourceId: "iron_ingot", amount: 2 }], durationSeconds: 5, powerDemandMw: 4, unlockLevel: 3 },
  { id: "copper_smelting", name: "Copper Smelting", machineId: "smelter", inputs: [{ resourceId: "copper_ore", amount: 3 }, { resourceId: "coal", amount: 1 }], outputs: [{ resourceId: "copper_ingot", amount: 2 }], durationSeconds: 5, powerDemandMw: 4, unlockLevel: 3 },
  { id: "steelmaking", name: "Steelmaking", machineId: "steel_furnace", inputs: [{ resourceId: "iron_ingot", amount: 2 }, { resourceId: "coal", amount: 1 }], outputs: [{ resourceId: "steel", amount: 2 }], durationSeconds: 6, powerDemandMw: 5, unlockLevel: 5 },
  { id: "aluminium_refining", name: "Aluminium Refining", machineId: "aluminium_refinery", inputs: [{ resourceId: "bauxite", amount: 3 }, { resourceId: "coal", amount: 1 }], outputs: [{ resourceId: "aluminium", amount: 2 }], durationSeconds: 6, powerDemandMw: 5, unlockLevel: 8 },
  { id: "silicon_refining", name: "Silicon Refining", machineId: "silicon_refinery", inputs: [{ resourceId: "quartz", amount: 3 }, { resourceId: "coal", amount: 1 }], outputs: [{ resourceId: "silicon", amount: 2 }], durationSeconds: 7, powerDemandMw: 6, unlockLevel: 14 },
  { id: "chemical_refining", name: "Chemical Refining", machineId: "chemical_reactor", inputs: [{ resourceId: "crude_oil", amount: 2 }, { resourceId: "water", amount: 1 }], outputs: [{ resourceId: "chemical_feedstock", amount: 2 }], durationSeconds: 5, powerDemandMw: 4, unlockLevel: 11 },
  { id: "polymer_compounding", name: "Polymer Compounding", machineId: "polymer_plant", inputs: [{ resourceId: "chemical_feedstock", amount: 2 }], outputs: [{ resourceId: "polymer_resin", amount: 2 }], durationSeconds: 6, powerDemandMw: 5, unlockLevel: 13 },
  { id: "motor_assembly", name: "Electric Motor Assembly", machineId: "motor_assembly", inputs: [{ resourceId: "iron_ingot", amount: 1 }, { resourceId: "chemical_feedstock", amount: 1 }], outputs: [{ resourceId: "electric_motor", amount: 1 }], durationSeconds: 8, powerDemandMw: 4, unlockLevel: 20 },
  { id: "circuit_assembly", name: "Circuit Board Assembly", machineId: "circuit_assembly", inputs: [{ resourceId: "copper_ingot", amount: 1 }, { resourceId: "silicon", amount: 1 }], outputs: [{ resourceId: "circuit_board", amount: 1 }], durationSeconds: 8, powerDemandMw: 6, unlockLevel: 18 }
];
