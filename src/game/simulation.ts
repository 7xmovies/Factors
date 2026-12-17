import type { NodeConnection } from "./types";

export type MachineKind = "mine" | "smelter" | "refinery" | "storage" | "generator" | "gas_generator" | "solar_plant" | "wind_turbine" | "battery" | "assembler" | "substation" | "transformer";
export interface RuntimeNode {
  id:string; kind:MachineKind; enabled:boolean; settings:Record<string,string|number|boolean>;
  inventory:Record<string,number>; progress:number;
  status:"running"|"idle"|"blocked"|"disabled"|"no-power"|"charging"|"full"|"power-saved";
  produced:number; consumed:number; powerUsed:number; powerGenerated:number;
}
export interface SimulationState {
  tick:number; nodes:RuntimeNode[]; totalProduced:number; totalTransferred:number;
  powerGenerated:number; powerConsumed:number; powerImported:number; powerExported:number; powerExportRevenue:number; creditsEarned:number; creditsSpent:number;
}
type Recipe={inputs:Record<string,number>;output:string;amount:number;duration:number;power:number};
const RECIPES:Record<string,Recipe>={
  iron_smelting:{inputs:{iron_ore:3},output:"iron_ingot",amount:2,duration:5,power:4},
  copper_smelting:{inputs:{copper_ore:3},output:"copper_ingot",amount:2,duration:5,power:4},
  aluminium_refining:{inputs:{bauxite:3},output:"aluminium",amount:2,duration:6,power:5},
  silicon_refining:{inputs:{quartz:3},output:"silicon",amount:2,duration:7,power:6},
  steelmaking:{inputs:{iron_ingot:2},output:"steel",amount:2,duration:6,power:5},
  chemical_refining:{inputs:{crude_oil:2,water:1},output:"chemical_feedstock",amount:2,duration:5,power:4},
  polymer_compounding:{inputs:{chemical_feedstock:2},output:"polymer_resin",amount:2,duration:6,power:5},
  motor_assembly:{inputs:{iron_ingot:1,chemical_feedstock:1},output:"electric_motor",amount:1,duration:8,power:4},
  circuit_assembly:{inputs:{copper_ingot:1,silicon:1},output:"circuit_board",amount:1,duration:8,power:6},
};
const DEFAULT_RECIPE:Partial<Record<MachineKind,string>>={smelter:"iron_smelting",refinery:"chemical_refining",assembler:"motor_assembly"};
const BUFFER_CAPACITY=100;
export interface PowerDispatchConfig {
  maxImportMW?: number;
  importPricePerMW?: number;
  exportEnabled?: boolean;
  maxExportMW?: number;
  exportPricePerMW?: number;
  peakDemandLimitMW?: number;
  powerSavingEnabled?: boolean;
  productionBonusPercent?: number;
  powerEfficiencyPercent?: number;
}
const total=(inventory:Record<string,number>)=>Object.values(inventory).reduce((sum,n)=>sum+n,0);
const recipeFor=(node:RuntimeNode)=>RECIPES[String(node.settings.recipeId??DEFAULT_RECIPE[node.kind]??"")];
const allowed:Record<string,string[]>={ore:["iron_ore","copper_ore","bauxite","quartz","iron_ingot"],fuel:["coal","natural_gas"],crude:["crude_oil","chemical_feedstock"],water:["water"],metal:["iron_ingot","copper_ingot","aluminium","steel"],components:["chemical_feedstock","polymer_resin","silicon","circuit_board","electric_motor"],material:[]};
function accepts(kind:MachineKind,portId:string,resourceId:string){return kind==="storage"||(allowed[portId]??[]).includes(resourceId);}
function outputResource(node:RuntimeNode):string|undefined{
  if(node.kind==="mine")return String(node.settings.resourceId??"iron_ore");
  if(node.kind==="smelter"||node.kind==="refinery"||node.kind==="assembler")return recipeFor(node)?.output;
  if(node.kind==="storage"){const preferred=String(node.settings.outputResource??"");if(preferred&&(node.inventory[preferred]??0)>0)return preferred;}
  return Object.keys(node.inventory).find(id=>(node.inventory[id]??0)>0);
}
export function createSimulationState(nodes:{id:string;kind:MachineKind;settings:Record<string,string|number|boolean>}[]):SimulationState{
  return {tick:0,nodes:nodes.map(n=>({id:n.id,kind:n.kind,enabled:true,settings:{...n.settings},inventory:(n.kind==="battery"?{energy:Math.max(0,Math.min(Number(n.settings.capacityMWh??100),Number(n.settings.initialChargeMWh??0)))}:{} ) as Record<string,number>,progress:0,status:"idle",produced:0,consumed:0,powerUsed:0,powerGenerated:0})),totalProduced:0,totalTransferred:0,powerGenerated:0,powerConsumed:0,powerImported:0,powerExported:0,powerExportRevenue:0,creditsEarned:0,creditsSpent:0};
}
export function syncSimulationNodes(state:SimulationState,nodes:{id:string;kind:MachineKind;settings:Record<string,string|number|boolean>}[]):SimulationState{
  const old=new Map(state.nodes.map(n=>[n.id,n]));
  return {...state,nodes:nodes.map(n=>{const prior=old.get(n.id);return prior?{...prior,kind:n.kind,settings:{...prior.settings,...n.settings},enabled:n.settings.enabled!==false}:{id:n.id,kind:n.kind,enabled:n.settings.enabled!==false,settings:{...n.settings},inventory:n.kind==="battery"?{energy:Math.max(0,Math.min(Number(n.settings.capacityMWh??100),Number(n.settings.initialChargeMWh??0)))}:{},progress:0,status:"idle" as const,produced:0,consumed:0,powerUsed:0,powerGenerated:0};})};
}
export function stepSimulation(state:SimulationState,connections:NodeConnection[],powerConfig:PowerDispatchConfig={}):SimulationState{
  const nodes=state.nodes.map(n=>({...n,inventory:{...n.inventory},settings:{...n.settings},powerUsed:0,powerGenerated:0}));
  const byId=new Map(nodes.map(n=>[n.id,n]));let transferred=0;
  // Electrical cables form isolated grids. Each disconnected group has its own supply.
  const parent=new Map(nodes.map(n=>[n.id,n.id]));
  const root=(id:string):string=>{const p=parent.get(id)??id;if(p===id)return id;const r=root(p);parent.set(id,r);return r;};
  const union=(a:string,b:string)=>{const ra=root(a),rb=root(b);if(ra!==rb)parent.set(rb,ra);};
  const powerEdges=connections.filter(edge=>edge.resourceId==="electricity");
  for(const edge of powerEdges)if(byId.has(edge.fromNodeId)&&byId.has(edge.toNodeId))union(edge.fromNodeId,edge.toNodeId);
  const gridByNode=new Map(nodes.map(node=>[node.id,root(node.id)]));
  const gridCapacity=new Map<string,number>(),gridLoss=new Map<string,number>();
  for(const edge of powerEdges){const grid=gridByNode.get(edge.fromNodeId);if(!grid)continue;gridCapacity.set(grid,Math.min(gridCapacity.get(grid)??Infinity,Math.max(0.1,Number(edge.capacityMW??25))));gridLoss.set(grid,(gridLoss.get(grid)??0)+0.01);}
  for(const node of nodes){const grid=gridByNode.get(node.id)!;if(node.kind==="substation"||node.kind==="transformer"){const rating=Math.max(0.1,Number(node.settings.gridCapacityMW??(node.kind==="substation"?50:20)));gridCapacity.set(grid,Math.min(gridCapacity.get(grid)??Infinity,rating));}}
  const generationByGrid=new Map<string,number>();
  for(const edge of connections){
    const source=byId.get(edge.fromNodeId),target=byId.get(edge.toNodeId);
    if(!source||!target||!source.enabled||!target.enabled||edge.resourceId==="electricity"||["generator","gas_generator","solar_plant","wind_turbine","battery","substation","transformer"].includes(source.kind))continue;
    const resource=edge.resourceId??outputResource(source);if(!resource||!accepts(target.kind,edge.toPortId,resource))continue;
    const available=source.inventory[resource]??0,capacity=Number(target.settings.capacity??BUFFER_CAPACITY);
    const room=Math.max(0,capacity-total(target.inventory));
    const rate=Math.min(Number(source.settings.transferRate??10),Number(target.settings.transferRate??10));
    const amount=Math.min(available,room,rate);if(amount<=0)continue;
    source.inventory[resource]=available-amount;target.inventory[resource]=(target.inventory[resource]??0)+amount;transferred+=amount;
  }
  let produced=0,powerGenerated=0,powerConsumed=0,creditsEarned=0;
  const productionMultiplier=1+Math.max(0,Number(powerConfig.productionBonusPercent??0))/100;
  const powerMultiplier=Math.max(0.5,1-Math.max(0,Number(powerConfig.powerEfficiencyPercent??0))/100);
  const outputAmount=(recipe:Recipe)=>Math.max(1,Math.round(recipe.amount*productionMultiplier));
  const maxImportMW=Math.max(0,Number(powerConfig.maxImportMW??0));
  const importPrice=Math.max(0,Number(powerConfig.importPricePerMW??2));
  const maxExportMW=Math.max(0,Number(powerConfig.maxExportMW??0));
  const exportPrice=Math.max(0,Number(powerConfig.exportPricePerMW??1));
  let imported=0;
  // Local plants dispatch first. Renewable output varies deterministically with simulation time.
  for(const node of nodes)if(node.enabled){
    if(node.kind==="generator"||node.kind==="gas_generator"){
      const fuelId=node.kind==="generator"?"coal":"natural_gas";
      const fuel=Number(node.settings.fuelPerTick??1);
      if((node.inventory[fuelId]??0)>=fuel){
        node.inventory[fuelId]-=fuel;node.consumed+=fuel;
        const generated=Math.max(0,Number(node.settings.outputMW??(node.kind==="generator"?5:7)));powerGenerated+=generated;node.powerGenerated+=generated;const grid=gridByNode.get(node.id)!;generationByGrid.set(grid,(generationByGrid.get(grid)??0)+generated);
        node.status=powerEdges.some(edge=>edge.fromNodeId===node.id||edge.toNodeId===node.id)?"running":"blocked";
      }else node.status="blocked";
    }else if(node.kind==="solar_plant"){
      const daylight=Math.max(0,Math.sin(((state.tick%24)/24)*Math.PI));
      const output=Math.max(0,Number(node.settings.outputMW??8))*daylight;
      powerGenerated+=output;node.powerGenerated+=output;const grid=gridByNode.get(node.id)!;generationByGrid.set(grid,(generationByGrid.get(grid)??0)+output);node.status=output>0.05?"running":"idle";
    }else if(node.kind==="wind_turbine"){
      const windFactor=0.35+0.45*(0.5+0.5*Math.sin((state.tick/7)*Math.PI));
      const output=Math.max(0,Number(node.settings.outputMW??6))*windFactor;
      powerGenerated+=output;node.powerGenerated+=output;const grid=gridByNode.get(node.id)!;generationByGrid.set(grid,(generationByGrid.get(grid)??0)+output);node.status="running";
    }
  }
  const availablePowerByGrid=new Map<string,number>();
  for(const [grid,generation] of generationByGrid){const loss=Math.min(0.25,gridLoss.get(grid)??0);const capacity=gridCapacity.get(grid)??0;availablePowerByGrid.set(grid,Math.min(generation*(1-loss),capacity));}
  let availablePower=0;
  const batteries=nodes.filter(node=>node.kind==="battery"&&node.enabled)
    .sort((a,b)=>Number(b.settings.dispatchPriority??b.settings.priority??5)-Number(a.settings.dispatchPriority??a.settings.priority??5));
  const batteryDischarge=(required:number,grid:string)=>{
    let delivered=0;
    for(const battery of batteries.filter(item=>gridByNode.get(item.id)===grid)){
      const capacity=Math.max(0,Number(battery.settings.capacityMWh??100));
      const stored=Math.max(0,Number(battery.inventory.energy??0));
      const reserve=capacity*Math.max(0,Math.min(100,Number(battery.settings.reservePercent??20)))/100;
      const availableStored=Math.max(0,stored-reserve);
      const rate=Math.max(0,Number(battery.settings.dischargeRateMW??5));
      const efficiency=Math.max(0.01,Math.min(1,Number(battery.settings.dischargeEfficiency??0.9)));
      const amount=Math.min(required-delivered,rate,availableStored*efficiency);
      if(amount<=0)continue;
      battery.inventory.energy=stored-amount/efficiency;
      delivered+=amount;
      battery.status="running";
      if(delivered>=required-1e-9)break;
    }
    return delivered;
  };
  for(const battery of nodes.filter(node=>node.kind==="battery"&&!node.enabled))battery.status="disabled";
  const peakDemandLimit=Math.max(0,Number(powerConfig.peakDemandLimitMW??0));
  const powerSavingEnabled=powerConfig.powerSavingEnabled===true;
  let scheduledDemand=0;
  const consumers=nodes.filter(node=>!["generator","gas_generator","solar_plant","wind_turbine","battery","substation","transformer"].includes(node.kind))
    .sort((a,b)=>Number(b.settings.priority??1)-Number(a.settings.priority??1));
  for(const node of consumers){
    if(!node.enabled){node.status="disabled";continue;}
    const grid=gridByNode.get(node.id)!;
    let availablePower=availablePowerByGrid.get(grid)??0;
    const recipe=recipeFor(node);
    const baseDemand=node.kind==="mine"?1:node.kind==="storage"?0.25:node.kind==="smelter"||node.kind==="refinery"||node.kind==="assembler"?(recipe?.power??4):0;
    const demand=baseDemand*powerMultiplier;
    if(powerSavingEnabled&&peakDemandLimit>0&&scheduledDemand+demand>peakDemandLimit+1e-9){node.status="power-saved";continue;}
    if(demand>availablePower){
      const shortage=demand-availablePower;
      const gridLimit=gridCapacity.get(grid)??0;
      const batterySupply=batteryDischarge(Math.min(shortage,Math.max(0,gridLimit-availablePower)),grid);
      availablePower+=batterySupply;
      const remainingShortage=shortage-batterySupply;
      const gridSupply=Math.min(remainingShortage,Math.max(0,maxImportMW-imported),Math.max(0,gridLimit-availablePower));
      imported+=gridSupply;availablePower+=gridSupply;
    }
    if(demand>availablePower+1e-9){node.status="no-power";continue;}
    availablePower-=demand;availablePowerByGrid.set(grid,availablePower);node.powerUsed=demand;powerConsumed+=demand;scheduledDemand+=demand;
    if(node.kind==="mine"){
      const id=String(node.settings.resourceId??"iron_ore"),cap=Number(node.settings.capacity??BUFFER_CAPACITY);
      const amount=Math.min(Number(node.settings.outputRate??2)*productionMultiplier,Math.max(0,cap-total(node.inventory)));
      if(amount>0){node.inventory[id]=(node.inventory[id]??0)+amount;node.produced+=amount;produced+=amount;node.status="running";}else node.status="blocked";
      continue;
    }
    if(node.kind==="storage"){node.status=total(node.inventory)>=Number(node.settings.capacity??BUFFER_CAPACITY)?"blocked":"idle";continue;}
    if(!recipe){node.status="idle";continue;}
    if(node.progress>0){node.progress--;if(node.progress===0){node.inventory[recipe.output]=(node.inventory[recipe.output]??0)+outputAmount(recipe);node.produced+=outputAmount(recipe);produced+=outputAmount(recipe);}node.status="running";continue;}
    const hasInputs=Object.entries(recipe.inputs).every(([id,n])=>(node.inventory[id]??0)>=n);
    const consumed=Object.values(recipe.inputs).reduce((sum,n)=>sum+n,0);
    if(hasInputs&&total(node.inventory)-consumed+outputAmount(recipe)<=Number(node.settings.capacity??BUFFER_CAPACITY)){
      for(const [id,n]of Object.entries(recipe.inputs)){node.inventory[id]-=n;node.consumed+=n;}
      node.progress=recipe.duration-1;node.status="running";
      if(node.progress===0){node.inventory[recipe.output]=(node.inventory[recipe.output]??0)+outputAmount(recipe);node.produced+=outputAmount(recipe);produced+=outputAmount(recipe);}
    }else node.status="blocked";
  }
  for(const node of nodes)if((node.kind==="substation"||node.kind==="transformer")&&node.enabled)node.status=powerEdges.some(edge=>edge.fromNodeId===node.id||edge.toNodeId===node.id)?"running":"blocked";
  for(const node of nodes)if(node.kind==="storage"&&node.enabled&&node.settings.sellSurplus===true){
    for(const [id,n]of Object.entries(node.inventory)){const sold=Math.min(n,Number(node.settings.sellRate??2));node.inventory[id]-=sold;creditsEarned+=sold*price(id);}
  }
  // Store unused local generation before offering the remaining surplus to the grid.
  let chargeablePower=0;
  for(const battery of [...batteries].sort((a,b)=>Number(b.settings.chargePriority??b.settings.priority??5)-Number(a.settings.chargePriority??a.settings.priority??5))){
    const grid=gridByNode.get(battery.id)!;
    const gridAvailable=availablePowerByGrid.get(grid)??0;
    const capacity=Math.max(0,Number(battery.settings.capacityMWh??100));
    const stored=Math.max(0,Number(battery.inventory.energy??0));
    const target=capacity*Math.max(0,Math.min(100,Number(battery.settings.chargeTargetPercent??90)))/100;
    const room=Math.max(0,target-stored);
    const rate=Math.max(0,Number(battery.settings.chargeRateMW??5));
    const efficiency=Math.max(0.01,Math.min(1,Number(battery.settings.chargeEfficiency??0.9)));
    const input=Math.min(gridAvailable,rate,room/efficiency);
    if(input>0){
      battery.inventory.energy=stored+input*efficiency;
      availablePowerByGrid.set(grid,gridAvailable-input);
      battery.status="charging";
    }else if(battery.status!=="running"){
      battery.status=room<=0.01?"full":"idle";
    }
  }
  for(const amount of availablePowerByGrid.values())chargeablePower+=amount;
  const exported=powerConfig.exportEnabled===true?Math.min(chargeablePower,maxExportMW):0;
  const creditsSpent=imported*importPrice;
  const exportRevenue=exported*exportPrice;
  return {tick:state.tick+1,nodes,totalProduced:state.totalProduced+produced,totalTransferred:state.totalTransferred+transferred,powerGenerated:state.powerGenerated+powerGenerated,powerConsumed:state.powerConsumed+powerConsumed,powerImported:state.powerImported+imported,powerExported:state.powerExported+exported,powerExportRevenue:state.powerExportRevenue+exportRevenue,creditsEarned:state.creditsEarned+creditsEarned,creditsSpent:state.creditsSpent+creditsSpent};
}
function price(id:string){return ({iron_ingot:18,copper_ingot:24,aluminium:22,steel:30,chemical_feedstock:16,polymer_resin:26,electric_motor:75,circuit_board:90}as Record<string,number>)[id]??5;}
