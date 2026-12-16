export interface ResourceDefinition {
  id: string;
  name: string;
  category: "ore" | "fuel" | "fluid" | "metal" | "chemical" | "component";
  unit: string;
  description: string;
}

export const RESOURCES: ResourceDefinition[] = [
  { id: "iron_ore", name: "Iron ore", category: "ore", unit: "t", description: "Iron-bearing mineral extracted from deposits." },
  { id: "copper_ore", name: "Copper ore", category: "ore", unit: "t", description: "Copper-bearing mineral used in electrical manufacturing." },
  { id: "coal", name: "Coal", category: "fuel", unit: "t", description: "Solid fuel and metallurgical feedstock." },
  { id: "natural_gas", name: "Natural gas", category: "fuel", unit: "m³", description: "Combustible gas used by gas-fired power stations and chemical plants." },
  { id: "bauxite", name: "Bauxite", category: "ore", unit: "t", description: "Primary ore for aluminium production." },
  { id: "quartz", name: "Quartz", category: "ore", unit: "t", description: "Silica-rich mineral used in glass and silicon production." },
  { id: "crude_oil", name: "Crude oil", category: "fluid", unit: "bbl", description: "Feedstock for refining and petrochemicals." },
  { id: "water", name: "Water", category: "fluid", unit: "m³", description: "Industrial process and cooling fluid." },
  { id: "iron_ingot", name: "Iron ingot", category: "metal", unit: "t", description: "Refined iron for further processing." },
  { id: "steel", name: "Steel", category: "metal", unit: "t", description: "Engineered iron-carbon alloy." },
  { id: "copper_ingot", name: "Copper ingot", category: "metal", unit: "t", description: "Refined copper for wiring and components." },
  { id: "aluminium", name: "Aluminium", category: "metal", unit: "t", description: "Lightweight metal refined from bauxite." },
  { id: "chemical_feedstock", name: "Chemical feedstock", category: "chemical", unit: "t", description: "Intermediate feedstock for chemical production." },
  { id: "polymer_resin", name: "Polymer resin", category: "chemical", unit: "t", description: "Plastic material for molded components." },
  { id: "silicon", name: "Electronic-grade silicon", category: "component", unit: "kg", description: "Purified silicon for semiconductor manufacturing." },
  { id: "circuit_board", name: "Circuit board", category: "component", unit: "pcs", description: "Electronic assembly substrate." },
  { id: "electric_motor", name: "Electric motor", category: "component", unit: "pcs", description: "Electromechanical drive component." },
];
