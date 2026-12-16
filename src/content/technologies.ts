export type TechnologyDefinition = {
  id: string;
  name: string;
  industryId: string;
  description: string;
  cost: number;
  requires: string[];
  unlockRecipes?: string[];
  unlockMachines?: string[];
  productionBonusPercent?: number;
  powerEfficiencyPercent?: number;
};

export const TECHNOLOGIES: TechnologyDefinition[] = [
  { id:"basic_industry", name:"Basic Industry", industryId:"mining", description:"Establish the foundations of industrial production.", cost:0, requires:[], productionBonusPercent:0 },
  { id:"copper_processing", name:"Copper Processing", industryId:"metallurgy", description:"Unlock copper smelting for electrical materials.", cost:4, requires:["basic_industry"], unlockRecipes:["copper_smelting"], productionBonusPercent:1 },
  { id:"steelmaking", name:"Steelmaking", industryId:"metallurgy", description:"Unlock structural steel production for heavier industry.", cost:6, requires:["basic_industry"], unlockRecipes:["steelmaking"], productionBonusPercent:2 },
  { id:"advanced_metallurgy", name:"Advanced Metallurgy", industryId:"metallurgy", description:"Refine aluminium and improve metal-processing throughput.", cost:10, requires:["steelmaking"], unlockRecipes:["aluminium_refining"], productionBonusPercent:3 },
  { id:"chemical_polymers", name:"Chemical Polymers", industryId:"chemicals", description:"Compound chemical feedstock into polymer resin.", cost:6, requires:["basic_industry"], unlockRecipes:["polymer_compounding"], productionBonusPercent:1 },
  { id:"gas_power", name:"Gas Power Systems", industryId:"energy", description:"Deploy gas-fired generation for dispatchable electricity.", cost:7, requires:["basic_industry"], unlockMachines:["gas_generator"], powerEfficiencyPercent:1 },
  { id:"solar_generation", name:"Solar Generation", industryId:"energy", description:"Build solar farms and diversify the factory energy mix.", cost:8, requires:["basic_industry"], unlockMachines:["solar_plant"], powerEfficiencyPercent:1 },
  { id:"wind_generation", name:"Wind Generation", industryId:"energy", description:"Deploy wind turbines for renewable generation.", cost:10, requires:["solar_generation"], unlockMachines:["wind_turbine"], powerEfficiencyPercent:1 },
  { id:"battery_storage", name:"Battery Storage", industryId:"energy", description:"Store surplus electricity and protect the factory from demand spikes.", cost:12, requires:["solar_generation"], unlockMachines:["battery"], powerEfficiencyPercent:2 },
  { id:"semiconductor_materials", name:"Semiconductor Materials", industryId:"electronics", description:"Purify quartz into electronic-grade silicon.", cost:9, requires:["copper_processing"], unlockRecipes:["silicon_refining"], productionBonusPercent:2 },
  { id:"circuit_fabrication", name:"Circuit Fabrication", industryId:"electronics", description:"Unlock circuit-board assembly from copper and silicon.", cost:14, requires:["semiconductor_materials"], unlockRecipes:["circuit_assembly"], productionBonusPercent:2 },
  { id:"electric_drives", name:"Electric Drives", industryId:"manufacturing", description:"Improve electromechanical production and factory energy efficiency.", cost:12, requires:["steelmaking","chemical_polymers"], productionBonusPercent:2, powerEfficiencyPercent:2 },
  { id:"precision_manufacturing", name:"Precision Manufacturing", industryId:"manufacturing", description:"Increase production yield through tighter process control.", cost:18, requires:["circuit_fabrication","electric_drives"], productionBonusPercent:4, powerEfficiencyPercent:2 },
  { id:"industrial_robotics", name:"Industrial Robotics", industryId:"manufacturing", description:"Automate advanced production and reduce machine energy overhead.", cost:22, requires:["precision_manufacturing"], productionBonusPercent:4, powerEfficiencyPercent:3 },
  { id:"autonomous_industry", name:"Autonomous Industry", industryId:"manufacturing", description:"Reach the highest level of industrial optimization.", cost:30, requires:["industrial_robotics"], productionBonusPercent:6, powerEfficiencyPercent:4 },
];

export const RECIPE_UNLOCKS: Record<string,string> = {
  copper_smelting:"copper_processing",
  steelmaking:"steelmaking",
  aluminium_refining:"advanced_metallurgy",
  polymer_compounding:"chemical_polymers",
  silicon_refining:"semiconductor_materials",
  circuit_assembly:"circuit_fabrication",
};

export const MACHINE_UNLOCKS: Record<string,string> = {
  gas_generator:"gas_power",
  solar_plant:"solar_generation",
  wind_turbine:"wind_generation",
  battery:"battery_storage",
};
