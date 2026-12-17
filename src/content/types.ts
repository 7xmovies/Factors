export type ResourceForm = "solid" | "liquid" | "gas" | "utility";
export type ResourceCategory = "ore" | "mineral" | "fuel" | "metal" | "chemical" | "industrial-gas" | "component" | "utility" | "advanced";
export type MachineSector = "extraction" | "processing" | "metallurgy" | "chemicals" | "electronics" | "manufacturing" | "logistics" | "power" | "support";
export type PortDirection = "input" | "output";
export type PortForm = ResourceForm | "any";

export interface ResourceDefinition {
  id: string;
  name: string;
  description: string;
  category: ResourceCategory;
  form: ResourceForm;
  basePrice: number;
  stackLimit: number;
  canBuy: boolean;
  canSell: boolean;
  canExtract: boolean;
  canProduce: boolean;
}

export interface MachinePort {
  id: string;
  direction: PortDirection;
  accepts: string[];
  form: PortForm;
  ratePerSecond: number;
}

export interface MachineDefinition {
  id: string;
  name: string;
  description: string;
  sector: MachineSector;
  unlockLevel: number;
  buildCost: number;
  maintenancePerMinute: number;
  powerDemandMw: number;
  ports: MachinePort[];
  recipeIds: string[];
}

export interface RecipeAmount {
  resourceId: string;
  amount: number;
}

export interface RecipeDefinition {
  id: string;
  name: string;
  machineId: string;
  inputs: RecipeAmount[];
  outputs: RecipeAmount[];
  durationSeconds: number;
  powerDemandMw: number;
  unlockLevel: number;
}

export interface Catalogue {
  resources: ResourceDefinition[];
  machines: MachineDefinition[];
  recipes: RecipeDefinition[];
}
