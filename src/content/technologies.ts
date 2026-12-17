import type { TechnologyDefinition } from "./types";

export const technologies: TechnologyDefinition[] = [
  { id: "basic_extraction", name: "Basic Extraction", description: "Unlocks efficient mineral extraction.", branch: "extraction", unlockLevel: 1, researchCost: 0, prerequisites: [], unlocksMachines: ["iron_extractor", "water_pump"] },
  { id: "ore_processing", name: "Ore Processing", description: "Introduces mineral preparation and smelting.", branch: "metallurgy", unlockLevel: 2, researchCost: 120, prerequisites: ["basic_extraction"], unlocksMachines: ["crusher", "ore_washer", "smelter"] },
  { id: "steelmaking", name: "Steelmaking", description: "Enables structural steel production.", branch: "metallurgy", unlockLevel: 5, researchCost: 260, prerequisites: ["ore_processing"], unlocksMachines: ["steel_furnace"] },
  { id: "industrial_chemistry", name: "Industrial Chemistry", description: "Unlocks petroleum and chemical processing.", branch: "chemistry", unlockLevel: 10, researchCost: 650, prerequisites: ["steelmaking"], unlocksMachines: ["oil_refinery", "chemical_reactor"] },
  { id: "polymer_science", name: "Polymer Science", description: "Enables synthetic materials.", branch: "chemistry", unlockLevel: 13, researchCost: 900, prerequisites: ["industrial_chemistry"], unlocksMachines: ["polymer_plant", "rubber_plant"] },
  { id: "silicon_processing", name: "Silicon Processing", description: "Prepares purified silicon for electronics.", branch: "electronics", unlockLevel: 14, researchCost: 1100, prerequisites: ["ore_processing"], unlocksMachines: ["silicon_refinery"] },
  { id: "microfabrication", name: "Microfabrication", description: "Unlocks wafers and semiconductor production.", branch: "electronics", unlockLevel: 17, researchCost: 1800, prerequisites: ["silicon_processing"], unlocksMachines: ["wafer_fabricator", "semiconductor_fab"] },
  { id: "automation_systems", name: "Automation Systems", description: "Unlocks industrial robotics and control systems.", branch: "automation", unlockLevel: 20, researchCost: 2400, prerequisites: ["polymer_science", "microfabrication"], unlocksMachines: ["robotics_assembly", "sensor_factory"] },
  { id: "advanced_manufacturing", name: "Advanced Manufacturing", description: "Enables vehicles and aerospace components.", branch: "manufacturing", unlockLevel: 23, researchCost: 3800, prerequisites: ["automation_systems"], unlocksMachines: ["vehicle_assembly", "aerospace_assembly"] }
];

export const technologiesById = Object.fromEntries(technologies.map((technology) => [technology.id, technology]));
