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

export type TechnologyBranch = "extraction" | "metallurgy" | "chemistry" | "electronics" | "automation" | "manufacturing" | "energy" | "logistics";
export interface TechnologyDefinition {
  id: string;
  name: string;
  description: string;
  branch: TechnologyBranch;
  unlockLevel: number;
  researchCost: number;
  prerequisites: string[];
  unlocksMachines: string[];
}
export type MissionObjectiveType = "produce" | "sell" | "deliver" | "build" | "research";
export interface MissionObjective { type: MissionObjectiveType; targetId: string; amount: number; }
export interface MissionRewards { credits: number; experience: number; unlockTechnologyIds: string[]; }
export interface MissionDefinition {
  id: string;
  name: string;
  description: string;
  chapter: number;
  unlockLevel: number;
  prerequisites: string[];
  objectives: MissionObjective[];
  rewards: MissionRewards;
}
export interface ProgressionLevel { level: number; experienceRequired: number; chapter: number; title: string; }
export interface ProgressionDefinition {
  maximumDefinedLevel: number;
  levels: ProgressionLevel[];
  antiFarming: { diminishingReturnsAfterRepeatedActions: number; repeatRewardMultiplier: number; resetWindowHours: number; };
}
export interface EconomyDefinition {
  currency: string;
  startingBalance: number;
  pricingModel: "bounded-hybrid";
  marketUpdateIntervalSeconds: number;
  maximumPriceChangePercent: number;
  minimumSellPriceMultiplier: number;
  maximumSellPriceMultiplier: number;
  defaultAutoSaleReserve: number;
  transactionCategories: string[];
  rules: {
    useIntegerCredits: boolean;
    requireSufficientFunds: boolean;
    settleElectricityByMwh: boolean;
    protectReservedInventory: boolean;
    autoSaleRequiresExplicitOptIn: boolean;
  };
}
