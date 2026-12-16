export interface IndustryDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  resourceIds: string[];
}

export const INDUSTRIES: IndustryDefinition[] = [
  { id: "mining", name: "Mining & Extraction", description: "Extract ores, fuels and industrial minerals.", icon: "⛏", resourceIds: ["iron_ore", "copper_ore", "coal", "bauxite", "quartz"] },
  { id: "metallurgy", name: "Metallurgy", description: "Transform ores into metals, alloys and structural materials.", icon: "⚒", resourceIds: ["iron_ore", "coal", "iron_ingot", "steel", "copper_ingot", "aluminium"] },
  { id: "chemicals", name: "Chemical Industries", description: "Refine feedstocks into chemicals, polymers and industrial compounds.", icon: "⚗", resourceIds: ["crude_oil", "water", "chemical_feedstock", "polymer_resin"] },
  { id: "electronics", name: "Electronics", description: "Manufacture silicon wafers, circuits and electronic components.", icon: "⌁", resourceIds: ["quartz", "copper_ingot", "silicon", "circuit_board"] },
  { id: "manufacturing", name: "Advanced Manufacturing", description: "Combine industrial components into machines and finished goods.", icon: "▦", resourceIds: ["steel", "circuit_board", "polymer_resin", "electric_motor"] },
];
