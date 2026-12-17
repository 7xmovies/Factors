export type ConnectionIssue="missing-node"|"missing-port"|"self-link"|"duplicate"|"incompatible-resource"|"input-already-connected";
type GraphNode={id:string;kind?:string;definitionId?:string;inputs:{id:string;direction:string;accepts?:string[]}[];outputs:{id:string;direction:string}[];settings:Record<string,string|number|boolean>};
import type {NodeConnection} from "./types";
const OUTPUTS:Record<string,string[]>={resource:["iron_ore","copper_ore","coal","bauxite","quartz","crude_oil","water","natural_gas"],ore:["iron_ore","copper_ore","coal","bauxite","quartz","crude_oil","water","natural_gas"],fuel:["coal","natural_gas"],crude:["crude_oil"],water:["water"],ingot:["iron_ingot","copper_ingot","aluminium","steel","silicon"],chemicals:["chemical_feedstock","polymer_resin"],product:["electric_motor","circuit_board"],material:[],power:["electricity"]};
const INPUTS:Record<string,string[]>={ore:["iron_ore","copper_ore","bauxite","quartz","iron_ingot"],fuel:["coal","natural_gas"],crude:["crude_oil","chemical_feedstock"],water:["water"],metal:["iron_ingot","copper_ingot","aluminium","steel"],components:["chemical_feedstock","polymer_resin","silicon","circuit_board","electric_motor"],material:[],power:["electricity"]};
export function validateConnection(nodes:GraphNode[],edges:NodeConnection[],candidate:Omit<NodeConnection,"id">):{valid:true}|{valid:false;issue:ConnectionIssue;message:string}{
 const fail=(issue:ConnectionIssue,message:string)=>({valid:false as const,issue,message});
 if(candidate.fromNodeId===candidate.toNodeId)return fail("self-link","A machine cannot connect to itself.");
 const source=nodes.find(n=>n.id===candidate.fromNodeId),target=nodes.find(n=>n.id===candidate.toNodeId);
 if(!source||!target)return fail("missing-node","One of the selected machines no longer exists.");
 const out=source.outputs.find(p=>p.id===candidate.fromPortId),input=target.inputs.find(p=>p.id===candidate.toPortId);
 if(!out||!input)return fail("missing-port","The selected port does not exist.");
 if(out.direction!=="output"||input.direction!=="input")return fail("missing-port","Connect an output to an input.");
 if(edges.some(e=>e.fromNodeId===candidate.fromNodeId&&e.fromPortId===candidate.fromPortId&&e.toNodeId===candidate.toNodeId&&e.toPortId===candidate.toPortId))return fail("duplicate","Those ports are already connected.");
 if(edges.some(e=>e.toNodeId===candidate.toNodeId&&e.toPortId===candidate.toPortId))return fail("input-already-connected","This input already has a source.");
 const kind=source.kind??source.definitionId??"";
 const produced=kind==="mine"?[String(source.settings.resourceId??"iron_ore")]:OUTPUTS[out.id]??[];
 const accepted=input.accepts??INPUTS[input.id]??[];
 if(target.kind!=="storage"&&target.definitionId!=="storage"&&produced.length&&accepted.length&&!produced.some(id=>accepted.includes(id)))return fail("incompatible-resource","These ports do not carry compatible resources."); if(candidate.resourceId==="electricity"){const sourceVoltage=Number(source.settings.outputVoltageKV??(kind==="transformer"?0.4:11));const targetVoltage=Number(target.settings.inputVoltageKV??0.4);if(Math.abs(sourceVoltage-targetVoltage)>0.001)return fail("incompatible-resource",`Voltage mismatch: ${sourceVoltage} kV output cannot connect to ${targetVoltage} kV input. Use a transformer.`);}
 return {valid:true};
}
