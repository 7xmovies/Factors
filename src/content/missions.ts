import type { MissionDefinition } from "./types";

export const missions: MissionDefinition[] = [
  { id: "first_output", name: "First Output", description: "Establish your first extraction line and produce iron ore.", chapter: 1, unlockLevel: 1, prerequisites: [], objectives: [{ type: "produce", targetId: "iron_ore", amount: 20 }], rewards: { credits: 500, experience: 100, unlockTechnologyIds: ["basic_extraction"] } },
  { id: "first_metal", name: "First Metal", description: "Smelt iron into useful industrial metal.", chapter: 2, unlockLevel: 3, prerequisites: ["first_output"], objectives: [{ type: "produce", targetId: "iron_ingot", amount: 10 }], rewards: { credits: 900, experience: 180, unlockTechnologyIds: ["ore_processing"] } },
  { id: "steel_foundation", name: "Steel Foundation", description: "Establish a dependable steel production line.", chapter: 3, unlockLevel: 5, prerequisites: ["first_metal"], objectives: [{ type: "produce", targetId: "steel", amount: 20 }], rewards: { credits: 1400, experience: 260, unlockTechnologyIds: ["steelmaking"] } },
  { id: "chemical_age", name: "Chemical Age", description: "Build a chemical production chain.", chapter: 4, unlockLevel: 10, prerequisites: ["steel_foundation"], objectives: [{ type: "produce", targetId: "chemical_feedstock", amount: 15 }], rewards: { credits: 2200, experience: 400, unlockTechnologyIds: ["industrial_chemistry"] } },
  { id: "connected_industry", name: "Connected Industry", description: "Deliver manufactured components to the market.", chapter: 5, unlockLevel: 18, prerequisites: ["chemical_age"], objectives: [{ type: "sell", targetId: "circuit_board", amount: 5 }], rewards: { credits: 3600, experience: 650, unlockTechnologyIds: ["microfabrication"] } }
];
