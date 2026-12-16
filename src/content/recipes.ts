import type { RecipeDefinition } from "../game/recipe";

export const STARTER_RECIPES: RecipeDefinition[] = [
  { id:"iron_smelting",name:"Iron smelting",industryId:"metallurgy",machineId:"smelter",durationSeconds:5,inputs:[{resourceId:"iron_ore",amount:3},{resourceId:"coal",amount:1}],outputs:[{resourceId:"iron_ingot",amount:2}],energyPerCycle:4 },
  { id:"copper_smelting",name:"Copper smelting",industryId:"metallurgy",machineId:"smelter",durationSeconds:5,inputs:[{resourceId:"copper_ore",amount:3},{resourceId:"coal",amount:1}],outputs:[{resourceId:"copper_ingot",amount:2}],energyPerCycle:4 },
  { id:"aluminium_refining",name:"Aluminium refining",industryId:"metallurgy",machineId:"smelter",durationSeconds:6,inputs:[{resourceId:"bauxite",amount:3},{resourceId:"coal",amount:1}],outputs:[{resourceId:"aluminium",amount:2}],energyPerCycle:5 },
  { id:"silicon_refining",name:"Silicon purification",industryId:"electronics",machineId:"smelter",durationSeconds:7,inputs:[{resourceId:"quartz",amount:3},{resourceId:"coal",amount:1}],outputs:[{resourceId:"silicon",amount:2}],energyPerCycle:6 },
  { id:"steelmaking",name:"Steelmaking",industryId:"metallurgy",machineId:"smelter",durationSeconds:6,inputs:[{resourceId:"iron_ingot",amount:2},{resourceId:"coal",amount:1}],outputs:[{resourceId:"steel",amount:2}],energyPerCycle:5 },
  { id:"chemical_refining",name:"Chemical refining",industryId:"chemicals",machineId:"refinery",durationSeconds:5,inputs:[{resourceId:"crude_oil",amount:2},{resourceId:"water",amount:1}],outputs:[{resourceId:"chemical_feedstock",amount:2}],energyPerCycle:4 },
  { id:"polymer_compounding",name:"Polymer compounding",industryId:"chemicals",machineId:"refinery",durationSeconds:6,inputs:[{resourceId:"chemical_feedstock",amount:2}],outputs:[{resourceId:"polymer_resin",amount:2}],energyPerCycle:5 },
  { id:"motor_assembly",name:"Electric motor assembly",industryId:"manufacturing",machineId:"assembler",durationSeconds:8,inputs:[{resourceId:"iron_ingot",amount:1},{resourceId:"chemical_feedstock",amount:1}],outputs:[{resourceId:"electric_motor",amount:1}],energyPerCycle:4 },
  { id:"circuit_assembly",name:"Circuit board assembly",industryId:"electronics",machineId:"assembler",durationSeconds:8,inputs:[{resourceId:"copper_ingot",amount:1},{resourceId:"silicon",amount:1}],outputs:[{resourceId:"circuit_board",amount:1}],energyPerCycle:6 },
];
