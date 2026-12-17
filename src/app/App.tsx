import { useCallback, useEffect, useMemo, useState, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { INDUSTRIES } from "../content/industries";
import { TECHNOLOGIES, MACHINE_UNLOCKS, RECIPE_UNLOCKS } from "../content/technologies";
import { STARTER_RECIPES } from "../content/recipes";
import { RESOURCES } from "../content/resources";
import type { NodeConnection, NodePort } from "../game/types";
import { validateConnection } from "../game/graph";
import { createSimulationState, stepSimulation, syncSimulationNodes } from "../game/simulation";
import { createEconomyState, settleEconomyTick } from "../game/economy";
import { awardResearchPoints, canResearchTechnology, createResearchState, getResearchBonuses, researchTechnology, type ResearchState } from "../game/research";
import "./app.css";

type Panel = "workspace" | "research" | "contracts";
type NodeKind = "mine" | "smelter" | "refinery" | "storage" | "generator" | "gas_generator" | "solar_plant" | "wind_turbine" | "battery" | "assembler" | "substation" | "transformer";
type WorkspaceNode = { id: string; kind: NodeKind; title: string; x: number; y: number; inputs: NodePort[]; outputs: NodePort[]; settings: Record<string, string | number | boolean> };
const NODE_DEFS: { kind: NodeKind; title: string; category: string; icon: string; inputs: string[]; outputs: string[]; unlockTechnologyId?: string }[] = [
  { kind: "mine", title: "Resource extractor", category: "Extraction", icon: "⛏", inputs: ["power"], outputs: ["resource"] },
  { kind: "smelter", title: "Smelter", category: "Processing", icon: "♨", inputs: ["ore", "power"], outputs: ["ingot"] },
  { kind: "refinery", title: "Chemical refinery", category: "Processing", icon: "⚗", inputs: ["crude", "water", "power"], outputs: ["chemicals"] },
  { kind: "storage", title: "Storage silo", category: "Logistics", icon: "▤", inputs: ["material", "power"], outputs: ["material"] },
  { kind: "generator", title: "Coal power plant", category: "Energy", icon: "♨", inputs: ["fuel"], outputs: ["power"] },
  { kind: "gas_generator", title: "Gas power plant", category: "Energy", icon: "♨", inputs: ["fuel"], outputs: ["power"], unlockTechnologyId:"gas_power" },
  { kind: "solar_plant", title: "Solar farm", category: "Energy", icon: "☀", inputs: [], outputs: ["power"], unlockTechnologyId:"solar_generation" },
  { kind: "wind_turbine", title: "Wind turbine", category: "Energy", icon: "✣", inputs: [], outputs: ["power"], unlockTechnologyId:"wind_generation" },
  { kind: "battery", title: "Battery storage", category: "Energy", icon: "▰", inputs: ["power"], outputs: ["power"], unlockTechnologyId:"battery_storage" },
  { kind: "assembler", title: "Assembler", category: "Manufacturing", icon: "▦", inputs: ["metal", "components", "power"], outputs: ["product"] },
  { kind: "substation", title: "Power substation", category: "Energy", icon: "⚡", inputs: ["power"], outputs: ["power"] },
  { kind: "transformer", title: "Power transformer", category: "Energy", icon: "⏚", inputs: ["power"], outputs: ["power"] },
];
const isPowerKind=(kind:NodeKind)=>["generator","gas_generator","solar_plant","wind_turbine","battery","substation","transformer"].includes(kind);
const makePort = (id: string, direction: "input" | "output"): NodePort => ({ id, direction, maxRate: id === "power" ? 25 : 10 });
const makeNode = (kind: NodeKind, x: number, y: number, index: number): WorkspaceNode => {
  const def = NODE_DEFS.find((item) => item.kind === kind)!;
  return { id: `node-${index}`, kind, title: def.title, x, y, inputs: def.inputs.map((id) => makePort(id, "input")), outputs: def.outputs.map((id) => makePort(id, "output")), settings: { enabled: true, priority: 1, ...(kind === "mine" ? { resourceId: "iron_ore" } : {}), ...(kind === "smelter" ? { recipeId: "iron_smelting" } : {}), ...(kind === "refinery" ? { recipeId: "chemical_refining" } : {}), ...(kind === "assembler" ? { recipeId: "motor_assembly" } : {}), ...(kind === "generator" ? { outputMW: 5, fuelPerTick: 1 } : {}), ...(kind === "gas_generator" ? { outputMW: 7, fuelPerTick: 1 } : {}), ...(kind === "solar_plant" ? { outputMW: 8 } : {}), ...(kind === "wind_turbine" ? { outputMW: 6 } : {}), ...(kind === "battery" ? { capacityMWh: 100, chargeRateMW: 5, dischargeRateMW: 5, chargeEfficiency: 0.9, dischargeEfficiency: 0.9, initialChargeMWh: 0 } : {}), ...(kind === "substation" ? { gridCapacityMW: 50 } : {}), ...(kind === "transformer" ? { gridCapacityMW: 20, inputVoltageKV: 11, outputVoltageKV: 0.4 } : {}), ...(kind === "substation" ? { inputVoltageKV: 11, outputVoltageKV: 11 } : {}), ...(["generator","gas_generator","solar_plant","wind_turbine"].includes(kind) ? { outputVoltageKV: 11 } : {}), ...(["mine","smelter","refinery","storage","assembler","battery"].includes(kind) ? { inputVoltageKV: 0.4, ...(kind === "battery" ? { outputVoltageKV: 0.4 } : {}) } : {}) } };
};

export default function App() {
  const [panel, setPanel] = useState<Panel>("workspace");
  const [selectedIndustry, setSelectedIndustry] = useState(INDUSTRIES[0].id);
  const [researchState, setResearchState] = useState<ResearchState>(() => createResearchState());
  const earnResearchPoints = useCallback((amount:number) => setResearchState((current) => awardResearchPoints(current, amount)), []);
  const researchBonuses = getResearchBonuses(researchState);
  const industry = INDUSTRIES.find((item) => item.id === selectedIndustry) ?? INDUSTRIES[0];
  return (
    <main className={`app-shell ${panel === "workspace" ? "workspace-focus" : ""}`}>
      <header className="topbar">
        <a className="brand" href="#" aria-label="NODEWORKS home"><span className="brand-mark">N</span><span>NODE<span className="brand-accent">WORKS</span></span></a>
        <div className="topbar-center"><span className="status-dot" /> WORKSPACE ENGINE <span className="version">M5.0</span></div>
        <div className="topbar-right"><span className="credits-label">ECONOMY</span><strong>LIVE</strong><button className="avatar" aria-label="Player profile">P</button></div>
      </header>
      <section className="metrics">
        <Metric label="CORPORATION" value="New venture" detail="Level 01" />
        <Metric label="PRODUCTION" value="Design mode" detail="Simulation not started" />
        <Metric label="POWER" value="0 MW" detail="No generators connected" />
        <Metric label="RESEARCH" value={`${researchState.unlockedTechnologyIds.length} / ${TECHNOLOGIES.length}`} detail={`${researchState.points} RP available`} />
      </section>
      <nav className="main-nav" aria-label="Main navigation">
        <NavButton active={panel === "workspace"} onClick={() => setPanel("workspace")}>⌘ Workspace</NavButton>
        <NavButton active={panel === "research"} onClick={() => setPanel("research")}>⌁ Research</NavButton>
        <NavButton active={panel === "contracts"} onClick={() => setPanel("contracts")}>▤ Contracts</NavButton>
      </nav>
      <section className="content">
        <aside className="sidebar">
          <div className="section-heading"><span>INDUSTRIES</span><span className="muted-count">{INDUSTRIES.length}</span></div>
          {INDUSTRIES.map((item) => <button key={item.id} className={`industry-item ${selectedIndustry === item.id ? "selected" : ""}`} onClick={() => setSelectedIndustry(item.id)}><span className="industry-icon">{item.icon}</span><span className="industry-copy"><strong>{item.name}</strong><small>{item.description}</small></span><span className="industry-arrow">›</span></button>)}
          <div className="sidebar-note"><span className="note-icon">✳</span><div><strong>Built to expand</strong><p>Industries share resources, machines and intermediate products.</p></div></div>
        </aside>
        <section className="main-panel">
          {panel === "workspace" && <Workspace industry={industry} unlockedTechnologyIds={researchState.unlockedTechnologyIds} researchBonuses={researchBonuses} onResearchPointsEarned={earnResearchPoints} onNavigate={setPanel} />}
          {panel === "research" && <ResearchLab state={researchState} onResearch={(id) => setResearchState((current) => researchTechnology(current,id))} />}
          {panel === "contracts" && <Placeholder title="Industrial contracts" description="Accept supply orders and production targets from external customers." />}
        </section>
      </section>
      <footer className="footer"><span>NODEWORKS INDUSTRIAL NETWORK SIMULATOR</span><span>RESEARCH SYSTEM · M5.0</span></footer>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}
function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button className={`nav-button ${active ? "active" : ""}`} onClick={onClick}>{children}</button>;
}

function Workspace({ industry, unlockedTechnologyIds, researchBonuses, onResearchPointsEarned, onNavigate }: { industry: (typeof INDUSTRIES)[number]; unlockedTechnologyIds:string[]; researchBonuses:{productionBonusPercent:number;powerEfficiencyPercent:number}; onResearchPointsEarned:(amount:number)=>void; onNavigate:(panel:Panel)=>void }) {
  const [nodes, setNodes] = useState<WorkspaceNode[]>([]);
  const [connections, setConnections] = useState<NodeConnection[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [snap, setSnap] = useState(true);
  const [workspaceZone, setWorkspaceZone] = useState<"factory"|"power">("factory");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [powerHouseOpen, setPowerHouseOpen] = useState(false);
  const [machineSearch, setMachineSearch] = useState("");
  const [machineCategory, setMachineCategory] = useState("All");
  const [previewMachine, setPreviewMachine] = useState<NodeKind>("mine");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [pendingPort, setPendingPort] = useState<{ nodeId: string; portId: string } | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const [connectionPointer, setConnectionPointer] = useState<{ x: number; y: number } | null>(null);
  const [snapTarget, setSnapTarget] = useState<{nodeId:string;portId:string}|null>(null);
  const [dragNode, setDragNode] = useState<{ id: string; pointerX: number; pointerY: number; x: number; y: number } | null>(null);
  const [pan, setPan] = useState<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);
  const [nextId, setNextId] = useState(1);
  const [running, setRunning] = useState(false);
  const [importCapacityMW, setImportCapacityMW] = useState(20);
  const [powerPricePerMW, setPowerPricePerMW] = useState(2);
  const [exportEnabled, setExportEnabled] = useState(false);
  const [exportCapacityMW, setExportCapacityMW] = useState(20);
  const [exportPricePerMW, setExportPricePerMW] = useState(1);
  const [peakDemandLimitMW, setPeakDemandLimitMW] = useState(0);
  const [powerSavingEnabled, setPowerSavingEnabled] = useState(false);
  const [simulation, setSimulation] = useState(() => createSimulationState([]));
  const simulationRef = useRef(simulation);
  const [economy, setEconomy] = useState(() => createEconomyState(5000));
  const advanceSimulation = () => {
    const previous = simulationRef.current;
    const unitPrice = Math.max(0, powerPricePerMW);
    const affordableImportCapacity = unitPrice === 0 ? importCapacityMW : Math.min(importCapacityMW, economy.balance / unitPrice);
    const next = stepSimulation(previous, connections, {
      maxImportMW: affordableImportCapacity,
      importPricePerMW: unitPrice,
      exportEnabled,
      maxExportMW: exportCapacityMW,
      exportPricePerMW,
      peakDemandLimitMW,
      powerSavingEnabled,
      productionBonusPercent:researchBonuses.productionBonusPercent,
      powerEfficiencyPercent:researchBonuses.powerEfficiencyPercent,
    });
    simulationRef.current = next;
    setSimulation(next);
    if(next.totalProduced>previous.totalProduced)onResearchPointsEarned(1);
    setEconomy((current) => settleEconomyTick(current, {
      tick: next.tick,
      powerCost: next.creditsSpent - previous.creditsSpent,
      salesRevenue: next.creditsEarned - previous.creditsEarned,
      powerRevenue: next.powerExportRevenue - previous.powerExportRevenue,
    }));
  };
  useEffect(() => {
    setSimulation((current) => {
      const next = syncSimulationNodes(current, nodes);
      simulationRef.current = next;
      return next;
    });
  }, [nodes]);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(advanceSimulation, 1000);
    return () => window.clearInterval(timer);
  }, [running, connections, importCapacityMW, powerPricePerMW, exportEnabled, exportCapacityMW, exportPricePerMW, peakDemandLimitMW, powerSavingEnabled, economy.balance, researchBonuses.productionBonusPercent, researchBonuses.powerEfficiencyPercent, onResearchPointsEarned]);
  const runtimeById = new Map(simulation.nodes.map((node) => [node.id, node]));
  const stepOnce = advanceSimulation;
  const selected = nodes.find((node) => node.id === selectedId) ?? null;

  const previewDef = NODE_DEFS.find((def) => def.kind === previewMachine) ?? NODE_DEFS[0];
  const isPowerNode=(node:WorkspaceNode)=>isPowerKind(node.kind);
  const powerNodes = nodes.filter(isPowerNode);
  const visibleNodes = nodes.filter(node=>workspaceZone==="power"?isPowerNode(node):!isPowerNode(node));
  const visibleNodeDefs = NODE_DEFS.filter((def) => (workspaceZone==="power"?isPowerKind(def.kind):!isPowerKind(def.kind)) && (machineCategory === "All" || def.category === machineCategory) && `${def.title} ${def.category}`.toLowerCase().includes(machineSearch.toLowerCase()));
  const activePower = simulation.nodes.reduce((sum,node)=>sum+node.powerGenerated,0);
  const machinePowerDemand = simulation.nodes.reduce((sum,node)=>sum+node.powerUsed,0);
  const powerCableCount = connections.filter(edge=>edge.resourceId==="electricity").length;
  const addNode = (kind: NodeKind) => {
    const requiredTechnology=MACHINE_UNLOCKS[kind];
    if(requiredTechnology&&!unlockedTechnologyIds.includes(requiredTechnology))return;
    const nodeX = Math.max(32, (window.innerWidth / 2 - offset.x) / scale - 105);
    const nodeY = Math.max(90, (window.innerHeight / 2 - offset.y) / scale - 55);
    const node = makeNode(kind, nodeX, nodeY, nextId);
    setNodes((current) => [...current, node]); setSelectedId(node.id); setInspectorOpen(true); setLibraryOpen(false); setPowerHouseOpen(false); setWorkspaceZone(isPowerKind(kind)?"power":"factory"); setNextId((value) => value + 1);
  };
  const updateNode = (id: string, patch: Partial<WorkspaceNode>) => setNodes((current) => current.map((node) => node.id === id ? { ...node, ...patch } : node));
  const removeSelected = () => { if (!selectedId) return; setNodes((current) => current.filter((node) => node.id !== selectedId)); setConnections((current) => current.filter((edge) => edge.fromNodeId !== selectedId && edge.toNodeId !== selectedId)); setSelectedId(null); setPendingPort(null); };
  const duplicateSelected = () => { if (!selected) return; const copy = { ...selected, id: `node-${nextId}`, title: `${selected.title} copy`, x: selected.x + 35, y: selected.y + 35, inputs: selected.inputs.map((port) => ({ ...port })), outputs: selected.outputs.map((port) => ({ ...port })), settings: { ...selected.settings } }; setNodes((current) => [...current, copy]); setSelectedId(copy.id); setNextId((value) => value + 1); };
  const handlePort = (node: WorkspaceNode, port: NodePort) => {
    if (port.direction === "output") { setPendingPort({ nodeId: node.id, portId: port.id }); setConnectionError(""); setConnectionPointer(null); setSnapTarget(null); return; }
    if (!pendingPort || pendingPort.nodeId === node.id) return;
    const sourceNode=nodes.find(item=>item.id===pendingPort.nodeId);
    const sourcePower=sourceNode?isPowerKind(sourceNode.kind):false; const targetPower=isPowerKind(node.kind);
    if(sourcePower!==targetPower && pendingPort.portId!=="power" && port.id!=="fuel"){setConnectionError("Separate workspaces only exchange electricity and generator fuel.");setPendingPort(null);return;}
    if(sourcePower!==targetPower && !(pendingPort.portId==="power"&&port.id==="power") && !(pendingPort.portId==="material"&&port.id==="fuel")){setConnectionError("Between workspaces, connect electricity or generator fuel only.");setPendingPort(null);return;}
    const candidate = { fromNodeId: pendingPort.nodeId, fromPortId: pendingPort.portId, toNodeId: node.id, toPortId: port.id, ...(pendingPort.portId === "power" && port.id === "power" ? { resourceId: "electricity" } : {}) };
    const validation = validateConnection(nodes, connections, candidate);
    if (!validation.valid) { setConnectionError(validation.message); setPendingPort(null); return; }
    setConnections((current) => [...current, { id: `edge-${Date.now()}-${current.length}`, ...candidate, ...(candidate.resourceId === "electricity" ? { capacityMW: Math.min(pendingNode?.outputs.find(item=>item.id===pendingPort.portId)?.maxRate??25, node.inputs.find(item=>item.id===port.id)?.maxRate??25) } : {}) }]);
    setConnectionError("");
    setPendingPort(null); setSnapTarget(null);
  };
  const onCanvasPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(".machine-node, button, input, select")) return;
    setSelectedId(null); setPan({ pointerX: event.clientX, pointerY: event.clientY, x: offset.x, y: offset.y });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onCanvasPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (pendingPort && snap) { const bounds=event.currentTarget.getBoundingClientRect(); const wx=(event.clientX-bounds.left-offset.x)/scale; const wy=(event.clientY-bounds.top-offset.y)/scale; let nearest:{nodeId:string;portId:string;distance:number}|null=null; for(const candidateNode of visibleNodes){if(candidateNode.id===pendingPort.nodeId)continue;for(const candidatePort of candidateNode.inputs){const p=portPoint(candidateNode,"input",candidatePort.id);const distance=Math.hypot(p.x-wx,p.y-wy);if(distance<30&&(!nearest||distance<nearest.distance))nearest={nodeId:candidateNode.id,portId:candidatePort.id,distance};}} setSnapTarget(nearest?{nodeId:nearest.nodeId,portId:nearest.portId}:null); } else setSnapTarget(null);
    if (pendingPort) { const bounds = event.currentTarget.getBoundingClientRect(); setConnectionPointer({ x: (event.clientX - bounds.left - offset.x) / scale, y: (event.clientY - bounds.top - offset.y) / scale }); }
    if (dragNode) {
      const rawX = dragNode.x + (event.clientX - dragNode.pointerX) / scale;
      const rawY = dragNode.y + (event.clientY - dragNode.pointerY) / scale;
      updateNode(dragNode.id, { x: snap ? Math.round(rawX / 20) * 20 : rawX, y: snap ? Math.round(rawY / 20) * 20 : rawY });
    } else if (pan) setOffset({ x: pan.x + event.clientX - pan.pointerX, y: pan.y + event.clientY - pan.pointerY });
  };
  const stopPointer = () => { setDragNode(null); setPan(null); setSnapTarget(null); };
  const portPoint = (node: WorkspaceNode, direction: "input" | "output", portId: string) => {
    const list = direction === "input" ? node.inputs : node.outputs;
    const index = list.findIndex((port) => port.id === portId);
    const y = 67 + Math.max(0, index) * 25;
    return { x: node.x + (direction === "input" ? 0 : 210), y: node.y + y };
  };
  const wires = useMemo(() => connections.map((edge) => {
    const from = visibleNodes.find((node) => node.id === edge.fromNodeId); const to = visibleNodes.find((node) => node.id === edge.toNodeId);
    if (!from || !to) return null;
    const a = portPoint(from, "output", edge.fromPortId); const b = portPoint(to, "input", edge.toPortId);
    const pathId=`wire-${edge.id.replace(/[^a-zA-Z0-9_-]/g,"")}`; const pathD=`M ${a.x} ${a.y} C ${a.x + 65} ${a.y}, ${b.x - 65} ${b.y}, ${b.x} ${b.y}`; const active=running&&(edge.resourceId==="electricity"?(runtimeById.get(from.id)?.powerGenerated??0)>0.01||(runtimeById.get(to.id)?.powerUsed??0)>0.01:(Object.values(runtimeById.get(from.id)?.inventory??{}).some(amount=>amount>0.01))); return <g key={edge.id}><path id={pathId} className={edge.resourceId === "electricity" ? "power-cable-wire" : "material-wire"} d={pathD} />{active&&<circle r={edge.resourceId==="electricity"?3.5:3} className={edge.resourceId==="electricity"?"power-flow-particle":"material-flow-particle"}><animateMotion dur={edge.resourceId==="electricity"?"1.8s":"2.8s"} repeatCount="indefinite" rotate="auto"><mpath href={`#${pathId}`}/></animateMotion></circle>}</g>;
  }), [connections, visibleNodes, running, simulation]);
  const pendingNode = pendingPort ? nodes.find((node) => node.id === pendingPort.nodeId) : null;
  const pendingStart = pendingNode && pendingPort ? portPoint(pendingNode, "output", pendingPort.portId) : null;
  const canvasStyle = { transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` } as CSSProperties;
  return (
    <div className="workspace-view"><div className="floating-hud"><div className="hud-cash"><strong>$ {economy.balance.toLocaleString("en-US",{maximumFractionDigits:0})}</strong><span>{economy.lifetimeIncome.toFixed(0)} CR earned</span></div><div className="hud-runtime"><span>◷</span><strong>{simulation.tick}s</strong><small>SIMULATION TICKS</small></div></div><div className="floating-right-rail"><button title="Grid and finance" onClick={()=>document.querySelector(".workspace-utilities")?.scrollIntoView({behavior:"smooth",block:"start"})}>⚙</button><button title="Research" onClick={()=>onNavigate("research")}>♜</button><button title="Contracts" onClick={()=>onNavigate("contracts")}>▤</button><button title="Power House" onClick={()=>setPowerHouseOpen(true)}>⚡</button><button title="Machine library" onClick={()=>setLibraryOpen(true)}>⬡</button></div>
      <div className="panel-title-row"><div><div className="eyebrow">CORPORATION / NETWORK DESIGN</div><h1>Industrial workspace</h1><p>Place machines, move them around and connect production ports.</p></div><div className="workspace-actions"><button className="simulation-button" onClick={() => setRunning((value) => !value)}>{running ? "Ⅱ Pause" : "▶ Run"}</button><button className="secondary-button" onClick={stepOnce} disabled={running}>Step</button><span className="simulation-readout">TICK {simulation.tick} · MADE {simulation.totalProduced.toFixed(0)} · POWER {simulation.powerGenerated} MW · USED {simulation.powerConsumed} MW · GRID IN {simulation.powerImported.toFixed(1)} · OUT {simulation.powerExported.toFixed(1)} MW · POWER NET {(simulation.powerExportRevenue-simulation.creditsSpent).toFixed(0)} CR</span><button className="secondary-button" onClick={() => { setNodes([]); setConnections([]); setSelectedId(null); setInspectorOpen(false); setLibraryOpen(false); setPendingPort(null); setConnectionPointer(null); setRunning(false); simulationRef.current = createSimulationState([]); setSimulation(simulationRef.current); }}>Clear canvas</button><button className="primary-button" onClick={() => setLibraryOpen(true)}>＋ Add node</button></div></div>
      <details className="workspace-utilities"><summary>⚡ Grid &amp; finance <span>Power exchange · Budget · Ledger</span></summary><section className="power-market"><div><strong>⚡ Regional electricity exchange</strong><small>Local generation is dispatched first. Batteries protect their reserve; priority controls decide which loads stay online.</small></div><label>IMPORT CAP MW<input aria-label="Grid import capacity in megawatts" type="number" min="0" max="500" value={importCapacityMW} onChange={(event) => setImportCapacityMW(Math.max(0,Math.min(500,Number(event.target.value)||0)))} /></label><label>BUY PRICE / MW<input aria-label="Electricity purchase price" type="number" min="0" max="1000" value={powerPricePerMW} onChange={(event) => setPowerPricePerMW(Math.max(0,Math.min(1000,Number(event.target.value)||0)))} /></label><label className="power-export-toggle"><span>Sell surplus power</span><input aria-label="Enable electricity exports" type="checkbox" checked={exportEnabled} onChange={(event) => setExportEnabled(event.target.checked)} /></label><label>EXPORT CAP MW<input aria-label="Grid export capacity in megawatts" type="number" min="0" max="500" value={exportCapacityMW} onChange={(event) => setExportCapacityMW(Math.max(0,Math.min(500,Number(event.target.value)||0)))} /></label><label>SELL PRICE / MW<input aria-label="Electricity export price" type="number" min="0" max="1000" value={exportPricePerMW} onChange={(event) => setExportPricePerMW(Math.max(0,Math.min(1000,Number(event.target.value)||0)))} /></label><label>PEAK LIMIT MW<input aria-label="Peak demand limit in megawatts" type="number" min="0" max="1000" value={peakDemandLimitMW} onChange={(event) => setPeakDemandLimitMW(Math.max(0,Math.min(1000,Number(event.target.value)||0)))} /></label><label className="power-export-toggle"><span>Automatic power saving</span><input aria-label="Enable automatic power saving" type="checkbox" checked={powerSavingEnabled} onChange={(event) => setPowerSavingEnabled(event.target.checked)} /></label><div className="power-market-account"><strong>{economy.balance.toFixed(0)} CR</strong><small>Available balance</small><small>IN {economy.lifetimeIncome.toFixed(0)} · OUT {economy.lifetimeExpenses.toFixed(0)}</small></div><span className="power-market-cost">MAX BUY / TICK: {(Math.min(importCapacityMW,powerPricePerMW===0?importCapacityMW:economy.balance/powerPricePerMW)*powerPricePerMW).toFixed(0)} CR<br/><small>Grid export {exportEnabled?"enabled":"disabled"} · Peak cap {powerSavingEnabled && peakDemandLimitMW>0 ? peakDemandLimitMW+" MW" : "off"}</small></span></section><section className="economy-ledger"><div className="economy-ledger-heading"><strong>FINANCIAL LEDGER</strong><span>TICK {economy.tick} · NET {(economy.lifetimeIncome-economy.lifetimeExpenses).toFixed(0)} CR</span></div>{economy.transactions.length===0 ? <p>No transactions yet. Run the factory to record electricity purchases and product sales.</p> : economy.transactions.slice(-4).reverse().map((entry)=><div className="economy-entry" key={entry.id}><span className={entry.type==="income"?"income":"expense"}>{entry.type==="income"?"+":"−"}{entry.amount.toFixed(1)} CR</span><span>{entry.description}</span><small>Tick {entry.tick} · Balance {entry.balanceAfter.toFixed(0)} CR</small></div>)}</section></details><div className="mobile-workspace-tools"><button className={libraryOpen ? "tool-active" : ""} onClick={() => setLibraryOpen((value) => !value)}>＋ Machines</button><span>{nodes.length} NODES · {connections.length} LINKS</span><button className={inspectorOpen ? "tool-active" : ""} onClick={() => setInspectorOpen((value) => !value)} disabled={!selected}>⚙ Inspector</button></div>{powerHouseOpen && <div className="powerhouse-backdrop" onClick={()=>setPowerHouseOpen(false)}><section className="powerhouse-panel" onClick={(event)=>event.stopPropagation()}><header className="powerhouse-heading"><div><span className="eyebrow">ENERGY INFRASTRUCTURE</span><h2>⚡ Power House</h2><p>Build and manage generators supplying electricity to your entire factory.</p></div><button onClick={()=>setPowerHouseOpen(false)}>×</button></header><div className="powerhouse-metrics"><div><small>GENERATION</small><strong>{activePower.toFixed(1)} MW</strong></div><div><small>FACTORY LOAD</small><strong>{machinePowerDemand.toFixed(1)} MW</strong></div><div><small>POWER ASSETS</small><strong>{powerNodes.length}</strong></div><div><small>CABLE LINKS</small><strong>{powerCableCount}</strong></div></div><div className="powerhouse-add"><strong>Build power equipment</strong>{NODE_DEFS.filter(def=>["generator","gas_generator","solar_plant","wind_turbine","battery","substation","transformer"].includes(def.kind)).map(def=>{const unlocked=!def.unlockTechnologyId||unlockedTechnologyIds.includes(def.unlockTechnologyId);return <button key={def.kind} disabled={!unlocked} onClick={()=>addNode(def.kind)}><span>{def.icon}</span><span>{def.title}<small>{unlocked?"Add to Power House":"Research required"}</small></span><b>＋</b></button>;})}</div><div className="powerhouse-assets"><strong>Installed power equipment</strong>{powerNodes.length===0?<p>No power equipment installed yet. Build a generator to supply your factory.</p>:powerNodes.map(node=>{const runtime=runtimeById.get(node.id);return <button key={node.id} onClick={()=>{setSelectedId(node.id);setInspectorOpen(true);setPowerHouseOpen(false);}}><span className="asset-icon">{NODE_DEFS.find(def=>def.kind===node.kind)?.icon}</span><span className="asset-copy"><b>{node.title}</b><small>{runtime?.status?.toUpperCase()??"IDLE"} · {node.kind.replaceAll("_"," ").toUpperCase()}</small></span><strong>{node.kind==="battery"?`${(runtime?.inventory.energy??0).toFixed(1)} MWh`:`${(runtime?.powerGenerated??0).toFixed(1)} MW`}</strong></button>;})}</div></section></div>}<div className="editor-layout">
        <aside className={`node-library ${libraryOpen ? "library-open" : ""}`}><div className="machine-modal-heading"><div><span className="eyebrow">MACHINE LIBRARY</span><strong>＋ Add Machine</strong></div><button onClick={() => setLibraryOpen(false)} aria-label="Close machine library">×</button></div><div className="machine-modal-toolbar"><input aria-label="Search machines" placeholder="Search machines..." value={machineSearch} onChange={(event)=>setMachineSearch(event.target.value)}/><span>{nodes.length} / 500</span></div><div className="machine-modal-body"><div className="machine-modal-list"><div className="machine-category-tabs">{["All","Extraction","Processing","Logistics","Energy","Manufacturing"].map((category)=><button key={category} className={machineCategory===category?"active":""} onClick={()=>setMachineCategory(category)}>{category}</button>)}</div><div className="machine-choice-grid">{visibleNodeDefs.map((def)=>{const required=def.unlockTechnologyId;const unlocked=!required||unlockedTechnologyIds.includes(required);const tech=TECHNOLOGIES.find((item)=>item.id===required);return <button className={`library-node ${previewMachine===def.kind?"machine-choice-active":""} ${unlocked?"":"library-node-locked"}`} key={def.kind} disabled={!unlocked} onClick={()=>addNode(def.kind)} aria-label={`Add ${def.title} to canvas`}><span>{unlocked?def.icon:"🔒"}</span><span><strong>{def.title}</strong><small>{unlocked?"Tap to add":`Research: ${tech?.name??"Technology"}`}</small></span><b aria-hidden="true">＋</b></button>;})}</div></div><div className="machine-preview"><div className="machine-preview-icon">{previewDef.icon}</div><h3>{previewDef.title}</h3><p>{previewDef.category} machine. Connect its ports to build your production network.</p><div className="machine-preview-meta"><span>INPUTS</span><strong>{previewDef.inputs.length?previewDef.inputs.join(", "):"None"}</strong><span>OUTPUTS</span><strong>{previewDef.outputs.join(", ")}</strong></div><button className="machine-add-confirm" disabled={Boolean(previewDef.unlockTechnologyId&&!unlockedTechnologyIds.includes(previewDef.unlockTechnologyId))} onClick={()=>addNode(previewDef.kind)}>＋ Add to canvas</button></div></div><div className="machine-modal-footer">{["All","Extraction","Processing","Energy","Manufacturing"].map((category)=><button key={category} className={machineCategory===category?"active":""} onClick={()=>setMachineCategory(category)}>{category==="All"?"▦":category==="Extraction"?"◉":category==="Processing"?"▤":category==="Energy"?"ϟ":"⚙"}</button>)}</div></aside>
        <div className="canvas-switcher"><button className={workspaceZone==="factory"?"active":""} onClick={()=>{setWorkspaceZone("factory");setPowerHouseOpen(false);setLibraryOpen(true);setMachineCategory("All");setPreviewMachine("mine");}}>＋ Machines</button><button className={workspaceZone==="power"?"active":""} onClick={()=>{setWorkspaceZone("power");setPowerHouseOpen(false);setLibraryOpen(true);setMachineCategory("Energy");setPreviewMachine("generator");}}>⚡ Power House</button></div>
        <div className="canvas-sim-controls"><span> TICK {simulation.tick} </span>{selected && <button className={inspectorOpen?"inspector-toggle-active":""} onClick={()=>setInspectorOpen(value=>!value)}>⚙ Inspector</button>}<button className={running?"is-running":""} onClick={()=>setRunning(value=>!value)}>{running?"Ⅱ Pause":"▶ Run"}</button><button onClick={stepOnce} disabled={running}>Step</button><button onClick={()=>{setNodes([]);setConnections([]);setSelectedId(null);setInspectorOpen(false);setPendingPort(null);setConnectionPointer(null);setRunning(false);setNextId(1);simulationRef.current=createSimulationState([]);setSimulation(simulationRef.current);setEconomy(createEconomyState(5000));}}>Clear</button></div>
        <div className="canvas-frame interactive-canvas" onPointerDown={onCanvasPointerDown} onPointerMove={onCanvasPointerMove} onPointerUp={stopPointer} onPointerCancel={stopPointer} onWheel={(event) => { event.preventDefault(); setScale((value) => Math.min(1.6, Math.max(.55, value + (event.deltaY < 0 ? .08 : -.08)))); }}>
          <div className={`canvas-grid ${snap ? "grid-visible" : "grid-hidden"}`} /><div className="power-grid-legend"><span><i/> Electrical cable</span><span><i className="material"/> Material link</span></div>
          <div className="canvas-world" style={canvasStyle}>
            <svg className="wire-layer" width="2400" height="1800" viewBox="0 0 2400 1800">{wires}{pendingStart && connectionPointer && <path className="wire-preview" d={`M ${pendingStart.x} ${pendingStart.y} C ${pendingStart.x + 65} ${pendingStart.y}, ${connectionPointer.x - 65} ${connectionPointer.y}, ${connectionPointer.x} ${connectionPointer.y}`} />}</svg>
            {snapTarget&&(()=>{const target=nodes.find(node=>node.id===snapTarget.nodeId);if(!target)return null;const point=portPoint(target,"input",snapTarget.portId);return <circle className="port-snap-indicator" cx={point.x} cy={point.y} r="13"/>;})()}
            {visibleNodes.map((node) => {
              const def = NODE_DEFS.find((item) => item.kind === node.kind)!;
              return <article key={node.id} className={`machine-node ${selectedId === node.id ? "focused" : ""}`} style={{ left: node.x, top: node.y }} onPointerDown={(event) => { event.stopPropagation(); setSelectedId(node.id); setInspectorOpen(true); setDragNode({ id: node.id, pointerX: event.clientX, pointerY: event.clientY, x: node.x, y: node.y }); (event.currentTarget.parentElement?.parentElement as HTMLElement)?.setPointerCapture?.(event.pointerId); }}>
                <header><span>{def.icon}</span><strong>{node.title}</strong><button aria-label={`Select ${node.title}`} onClick={(event) => { event.stopPropagation(); setSelectedId(node.id); setInspectorOpen(true); }}>···</button></header>
                <div className="node-body"><div className="node-port-list">{node.inputs.map((port) => <button key={port.id} className={`port-row input-port ${pendingPort ? "input-connect-target" : ""}`} onPointerDown={(event) => {event.stopPropagation();}} onPointerUp={(event)=>{event.stopPropagation();if(pendingPort)handlePort(node,port);}} onClick={(event) => { event.stopPropagation(); handlePort(node, port); }}><i />{port.id}</button>)}</div><span className={`node-state runtime-${runtimeById.get(node.id)?.status ?? "idle"}`}>{runtimeById.get(node.id)?.status?.toUpperCase() ?? "IDLE"}</span><span className="node-power-readout">⚡ {runtimeById.get(node.id)?.powerGenerated ? `+${runtimeById.get(node.id)?.powerGenerated.toFixed(1)} MW` : `${(runtimeById.get(node.id)?.powerUsed??0).toFixed(1)} MW`}</span><div className="node-port-list output-list">{node.outputs.map((port) => <button key={port.id} className={`port-row output-port ${pendingPort?.nodeId === node.id && pendingPort.portId === port.id ? "port-pending" : ""}`} onPointerDown={(event) => { event.stopPropagation(); if(port.direction==="output"){setPendingPort({nodeId:node.id,portId:port.id});setConnectionError("");const bounds=(event.currentTarget.closest(".interactive-canvas") as HTMLElement| null)?.getBoundingClientRect();if(bounds)setConnectionPointer({x:(event.clientX-bounds.left-offset.x)/scale,y:(event.clientY-bounds.top-offset.y)/scale});} }} onClick={(event) => { event.stopPropagation(); handlePort(node, port); }}>{port.id}<i /></button>)}</div><div className="node-inventory">{Object.entries(runtimeById.get(node.id)?.inventory ?? {}).filter(([, amount]) => amount > 0.01).map(([resourceId, amount]) => <span key={resourceId}>{resourceId.replaceAll("_", " ")} <b>{amount.toFixed(0)}</b></span>)}{(runtimeById.get(node.id)?.progress ?? 0) > 0 && <span className="node-progress">PROCESSING · {runtimeById.get(node.id)?.progress}t</span>}</div></div>
              </article>;
            })}
          </div>
          {visibleNodes.length === 0 && <div className="canvas-empty compact-empty"><div className="empty-symbol">⌘</div><h2>Blank canvas ready</h2><p>Open Machines or Power House to add equipment. Draw a connection from an output connector to an input connector.</p></div>}
          <div className="canvas-toolbar"><button onClick={() => setScale((value) => Math.max(.55, value - .1))}>−</button><span>{Math.round(scale * 100)}%</span><button onClick={() => setScale((value) => Math.min(1.6, value + .1))}>＋</button><button onClick={() => { setScale(1); setOffset({ x: 0, y: 0 }); }}>Reset</button></div>
          <div className="canvas-coordinate">{nodes.length} NODES · {connections.length} CONNECTIONS</div>
        </div>
        <aside className={`inspector ${inspectorOpen ? "inspector-open" : ""}`}><div className="mobile-drawer-heading"><strong>Machine inspector</strong><button onClick={() => setInspectorOpen(false)} aria-label="Close inspector">×</button></div><div className="tool-heading">INSPECTOR</div>{selected ? <><div className="inspector-name"><span>{NODE_DEFS.find((item) => item.kind === selected.kind)?.icon}</span><div><strong>{selected.title}</strong><small>{selected.id}</small></div></div><label className="field-label">NODE NAME<input value={selected.title} onChange={(event) => updateNode(selected.id, { title: event.target.value })} /></label><div className="machine-control-actions"><button onClick={()=>updateNode(selected.id,{settings:{...selected.settings,enabled:!Boolean(selected.settings.enabled)}})}>{selected.settings.enabled===false?"▶ Resume machine":"Ⅱ Pause machine"}</button><button className="danger-action" onClick={removeSelected}>Delete machine</button></div><label className="toggle-row"><span>Machine enabled</span><input type="checkbox" checked={Boolean(selected.settings.enabled)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, enabled: event.target.checked } })} /></label><label className="field-label">PRIORITY<input type="number" min="1" max="10" value={Number(selected.settings.priority ?? 1)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, priority: Number(event.target.value) } })} /></label>{selected.kind === "smelter" && <label className="field-label">PRODUCTION RECIPE<select value={String(selected.settings.recipeId ?? "iron_smelting")} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, recipeId: event.target.value } })}>{STARTER_RECIPES.filter((recipe)=>recipe.machineId==="smelter"&&(!RECIPE_UNLOCKS[recipe.id]||unlockedTechnologyIds.includes(RECIPE_UNLOCKS[recipe.id]))).map((recipe)=><option key={recipe.id} value={recipe.id}>{recipe.name}</option>)}</select></label>}{selected.kind === "refinery" && <label className="field-label">PRODUCTION RECIPE<select value={String(selected.settings.recipeId ?? "chemical_refining")} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, recipeId: event.target.value } })}>{STARTER_RECIPES.filter((recipe)=>recipe.machineId==="refinery"&&(!RECIPE_UNLOCKS[recipe.id]||unlockedTechnologyIds.includes(RECIPE_UNLOCKS[recipe.id]))).map((recipe)=><option key={recipe.id} value={recipe.id}>{recipe.name}</option>)}</select></label>}{selected.kind === "assembler" && <label className="field-label">PRODUCTION RECIPE<select value={String(selected.settings.recipeId ?? "motor_assembly")} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, recipeId: event.target.value } })}>{STARTER_RECIPES.filter((recipe)=>recipe.machineId==="assembler"&&(!RECIPE_UNLOCKS[recipe.id]||unlockedTechnologyIds.includes(RECIPE_UNLOCKS[recipe.id]))).map((recipe)=><option key={recipe.id} value={recipe.id}>{recipe.name}</option>)}</select></label>}{selected.kind === "storage" && <><label className="field-label">STORAGE CAPACITY<input type="number" min="10" max="1000" value={Number(selected.settings.capacity ?? 100)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, capacity: Math.max(10, Number(event.target.value)) } })} /></label><label className="field-label">TRANSFER RATE / TICK<input type="number" min="1" max="100" value={Number(selected.settings.transferRate ?? 10)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, transferRate: Math.max(1, Number(event.target.value)) } })} /></label><label className="field-label">OUTPUT RESOURCE<select value={String(selected.settings.outputResource??"auto")} onChange={(event)=>updateNode(selected.id,{settings:{...selected.settings,outputResource:event.target.value==="auto"?"":event.target.value}})}><option value="auto">Automatic (first available)</option><option value="coal">Coal — power generators</option><option value="natural_gas">Natural gas — gas generators</option><option value="iron_ore">Iron ore</option><option value="copper_ore">Copper ore</option><option value="bauxite">Bauxite</option><option value="quartz">Quartz</option><option value="crude_oil">Crude oil</option><option value="water">Water</option></select></label><label className="toggle-row"><span>Sell stored goods</span><input type="checkbox" checked={selected.settings.sellSurplus === true} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, sellSurplus: event.target.checked } })} /></label></>}{["generator","gas_generator","solar_plant","wind_turbine"].includes(selected.kind) && <><label className="field-label">POWER OUTPUT (MW)<input type="number" min="1" max="100" value={Number(selected.settings.outputMW ?? (selected.kind === "solar_plant" ? 8 : selected.kind === "wind_turbine" ? 6 : selected.kind === "gas_generator" ? 7 : 5))} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, outputMW: Math.max(1, Number(event.target.value)) } })} /></label>{["generator","gas_generator"].includes(selected.kind) && <label className="field-label">FUEL / TICK<input type="number" min="0.1" max="100" step="0.1" value={Number(selected.settings.fuelPerTick ?? 1)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, fuelPerTick: Math.max(0.1, Number(event.target.value)) } })} /></label>}<div className="runtime-summary">{selected.kind === "generator" ? "Fuel: coal · Output is dispatchable" : selected.kind === "gas_generator" ? "Fuel: natural gas · Output is dispatchable" : selected.kind === "solar_plant" ? "Renewable: solar · Output follows daylight cycle" : "Renewable: wind · Output varies with wind conditions"}</div></>}{(selected.kind === "substation"||selected.kind === "transformer") && <><label className="field-label">GRID THROUGHPUT LIMIT (MW)<input type="number" min="1" max="1000" value={Number(selected.settings.gridCapacityMW??(selected.kind==="substation"?50:20))} onChange={(event)=>updateNode(selected.id,{settings:{...selected.settings,gridCapacityMW:Math.max(1,Number(event.target.value)||1)}})}/></label><label className="field-label">INPUT VOLTAGE (kV)<input type="number" min="0.1" max="500" step="0.1" value={Number(selected.settings.inputVoltageKV??(selected.kind==="transformer"?11:11))} onChange={(event)=>updateNode(selected.id,{settings:{...selected.settings,inputVoltageKV:Math.max(0.1,Number(event.target.value)||0.1)}})}/></label><label className="field-label">OUTPUT VOLTAGE (kV)<input type="number" min="0.1" max="500" step="0.1" value={Number(selected.settings.outputVoltageKV??11)} onChange={(event)=>updateNode(selected.id,{settings:{...selected.settings,outputVoltageKV:Math.max(0.1,Number(event.target.value)||0.1)}})}/></label><div className="runtime-summary">{selected.kind==="substation"?"Distributes electricity across connected cable branches.":"Steps grid capacity down for local distribution."}<br/>Connect a power input to its power output to extend the same grid.</div></>}{selected.kind === "battery" && <><label className="field-label">ENERGY CAPACITY (MWh)<input type="number" min="1" max="10000" value={Number(selected.settings.capacityMWh ?? 100)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, capacityMWh: Math.max(1, Number(event.target.value) || 1) } })} /></label><label className="field-label">CHARGE RATE (MW)<input type="number" min="0" max="1000" value={Number(selected.settings.chargeRateMW ?? 5)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, chargeRateMW: Math.max(0, Number(event.target.value) || 0) } })} /></label><label className="field-label">DISCHARGE RATE (MW)<input type="number" min="0" max="1000" value={Number(selected.settings.dischargeRateMW ?? 5)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, dischargeRateMW: Math.max(0, Number(event.target.value) || 0) } })} /></label><label className="field-label">CHARGE EFFICIENCY (%)<input type="number" min="1" max="100" value={Math.round(Number(selected.settings.chargeEfficiency ?? 0.9) * 100)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, chargeEfficiency: Math.max(0.01, Math.min(1, (Number(event.target.value) || 1) / 100)), dischargeEfficiency: Math.max(0.01, Math.min(1, (Number(event.target.value) || 1) / 100)) } })} /></label><label className="field-label">MINIMUM RESERVE (%)<input type="number" min="0" max="100" value={Number(selected.settings.reservePercent ?? 20)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, reservePercent: Math.max(0, Math.min(100, Number(event.target.value) || 0)) } })} /></label><label className="field-label">CHARGE TARGET (%)<input type="number" min="0" max="100" value={Number(selected.settings.chargeTargetPercent ?? 90)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, chargeTargetPercent: Math.max(0, Math.min(100, Number(event.target.value) || 0)) } })} /></label><label className="field-label">DISPATCH PRIORITY<input type="number" min="1" max="10" value={Number(selected.settings.dispatchPriority ?? 5)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, dispatchPriority: Math.max(1, Math.min(10, Number(event.target.value) || 1)) } })} /></label><label className="field-label">CHARGE PRIORITY<input type="number" min="1" max="10" value={Number(selected.settings.chargePriority ?? 5)} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, chargePriority: Math.max(1, Math.min(10, Number(event.target.value) || 1)) } })} /></label><div className="runtime-summary">Stored energy: {(runtimeById.get(selected.id)?.inventory.energy ?? 0).toFixed(1)} / {Number(selected.settings.capacityMWh ?? 100)} MWh<br/>Smart dispatch: discharge before grid imports; charge before exports.</div></>}{selected.kind === "mine" && <label className="field-label">EXTRACTION RESOURCE<select value={String(selected.settings.resourceId ?? "iron_ore")} onChange={(event) => updateNode(selected.id, { settings: { ...selected.settings, resourceId: event.target.value } })}><option value="iron_ore">Iron ore</option><option value="copper_ore">Copper ore</option><option value="coal">Coal</option><option value="bauxite">Bauxite</option><option value="quartz">Quartz</option><option value="crude_oil">Crude oil</option><option value="water">Water</option><option value="natural_gas">Natural gas</option></select></label>}<section className="inspector-telemetry"><div className="telemetry-heading"><strong>LIVE MACHINE TELEMETRY</strong><span>NODE {selected.id.replace("node-","#")}</span></div><div className="telemetry-grid"><div><small>POWER DRAW</small><strong>{(runtimeById.get(selected.id)?.powerUsed??0).toFixed(2)} <i>MW</i></strong></div><div><small>POWER OUTPUT</small><strong>{(runtimeById.get(selected.id)?.powerGenerated??0).toFixed(2)} <i>MW</i></strong></div><div><small>PRODUCED</small><strong>{(runtimeById.get(selected.id)?.produced??0).toFixed(1)}</strong></div><div><small>CONSUMED</small><strong>{(runtimeById.get(selected.id)?.consumed??0).toFixed(1)}</strong></div></div><div className="telemetry-heading"><strong>CONNECTED LINKS</strong><span>{connections.filter(edge=>edge.fromNodeId===selected.id||edge.toNodeId===selected.id).length} TOTAL</span></div>{connections.filter(edge=>edge.fromNodeId===selected.id||edge.toNodeId===selected.id).length===0?<p className="telemetry-empty">No connections. Select an output port to start wiring this machine.</p>:connections.filter(edge=>edge.fromNodeId===selected.id||edge.toNodeId===selected.id).map(edge=>{const outgoing=edge.fromNodeId===selected.id;const otherId=outgoing?edge.toNodeId:edge.fromNodeId;const other=nodes.find(node=>node.id===otherId);return <div className="telemetry-link" key={edge.id}><span className={edge.resourceId==="electricity"?"telemetry-power-dot":"telemetry-material-dot"}/><span><b>{outgoing?"OUT →":"← IN"} {edge.resourceId==="electricity"?"ELECTRICITY":edge.fromPortId.toUpperCase()}</b><small>{other?.title??"Missing node"}</small></span><button onClick={()=>setConnections(current=>current.filter(item=>item.id!==edge.id))}>Disconnect</button></div>;})}</section><div className="runtime-summary">Status: {runtimeById.get(selected.id)?.status?.toUpperCase() ?? "IDLE"}<br/>Electrical cable links: {connections.filter(edge=>edge.resourceId==="electricity"&&(edge.fromNodeId===selected.id||edge.toNodeId===selected.id)).length}<br/>Electricity used: {(runtimeById.get(selected.id)?.powerUsed??0).toFixed(2)} MW<br/>Electricity generated: {(runtimeById.get(selected.id)?.powerGenerated??0).toFixed(2)} MW<br/>Materials produced: {runtimeById.get(selected.id)?.produced ?? 0}<br/>Materials consumed: {runtimeById.get(selected.id)?.consumed ?? 0}<br/>Inventory: {Object.entries(runtimeById.get(selected.id)?.inventory??{}).map(([id,amount])=>`${id.replaceAll("_"," ")} ${amount.toFixed(1)}`).join(" · ")||"Empty"}</div><div className="inspector-actions"><button onClick={duplicateSelected}>Duplicate</button><button className="danger-action" onClick={removeSelected}>Delete</button></div></> : <div className="inspector-empty">Select a machine on the canvas to edit its settings.</div>}<div className="snap-setting"><label><input type="checkbox" checked={snap} onChange={(event) => setSnap(event.target.checked)} /> Snap to grid</label><small>Grid spacing: 20 units</small></div></aside>
      </div>
      <div className="industry-detail"><div><span className="eyebrow">SELECTED INDUSTRY</span><h3>{industry.icon} {industry.name}</h3><p>{industry.description}</p></div><div className="resource-chips">{industry.resourceIds.map((id) => { const resource = RESOURCES.find((item) => item.id === id); return resource ? <span key={id} className="resource-chip">{resource.name}</span> : null; })}</div></div>
      {pendingPort && <div className="connection-hint connection-active"><strong>CONNECTING</strong><span>{pendingNode?.title} · {pendingPort.portId}</span><span>{pendingNode && isPowerKind(pendingNode.kind)!==(workspaceZone==="power") ? `Switch to ${isPowerKind(pendingNode.kind)?"Machines":"Power House"} to choose the destination.` : "Drag to a highlighted input, or tap an input to finish the connection."}</span><button onClick={() => { setPendingPort(null); setConnectionPointer(null); setSnapTarget(null); }}>Cancel</button></div>}{connectionError && <div className="connection-hint">{connectionError} <button onClick={() => setConnectionError("")}>Dismiss</button></div>}
    </div>
  );
}

function ResearchLab({state,onResearch}:{state:ResearchState;onResearch:(id:string)=>void}) {
  const bonuses=getResearchBonuses(state);
  const completed=state.unlockedTechnologyIds.length;
  return <div className="research-view">
    <div className="research-heading"><div><div className="eyebrow">TECHNOLOGY / INDUSTRIAL DEVELOPMENT</div><h1>Research laboratory</h1><p>Earn research points by running production. Unlock recipes, power infrastructure and industrial efficiency.</p></div><div className="research-wallet"><strong>{state.points} RP</strong><small>AVAILABLE RESEARCH</small></div></div>
    <div className="research-summary"><div><span>TECHNOLOGIES</span><strong>{completed} / {TECHNOLOGIES.length}</strong></div><div><span>PRODUCTION BONUS</span><strong>+{bonuses.productionBonusPercent}%</strong></div><div><span>POWER EFFICIENCY</span><strong>−{bonuses.powerEfficiencyPercent}%</strong></div></div>
    <div className="research-explainer">Every simulation tick that produces material earns 1 research point. Complete prerequisite technologies to open the next branches.</div>
    <div className="technology-grid">{TECHNOLOGIES.map((technology,index)=>{
      const unlocked=state.unlockedTechnologyIds.includes(technology.id);
      const prerequisitesMet=technology.requires.every((id)=>state.unlockedTechnologyIds.includes(id));
      const affordable=state.points>=technology.cost;
      const available=!unlocked&&prerequisitesMet&&affordable;
      const requires=technology.requires.map((id)=>TECHNOLOGIES.find((item)=>item.id===id)?.name??id);
      return <article key={technology.id} className={`technology-card ${unlocked?"technology-unlocked":available?"technology-available":"technology-locked"}`}>
        <div className="technology-card-top"><span className="technology-index">T-{String(index+1).padStart(2,"0")}</span><span className="technology-sector">{technology.industryId.replaceAll("_"," ")}</span></div>
        <h3>{technology.name}</h3><p>{technology.description}</p>
        <div className="technology-effects">{technology.unlockRecipes?.map((id)=><span key={id}>Recipe: {STARTER_RECIPES.find((recipe)=>recipe.id===id)?.name??id}</span>)}{technology.unlockMachines?.map((id)=><span key={id}>Machine: {NODE_DEFS.find((node)=>node.kind===id)?.title??id}</span>)}{technology.productionBonusPercent?<span>Production +{technology.productionBonusPercent}%</span>:null}{technology.powerEfficiencyPercent?<span>Power efficiency +{technology.powerEfficiencyPercent}%</span>:null}</div>
        <div className="technology-card-bottom"><div><strong>{unlocked?"RESEARCHED":technology.cost===0?"STARTER":`${technology.cost} RP`}</strong><small>{unlocked?"Unlocked":requires.length? `Requires: ${requires.join(", ")}`:"Available"}</small></div>
          {unlocked?<span className="technology-check">✓ UNLOCKED</span>:<button disabled={!canResearchTechnology(state,technology.id)} onClick={()=>onResearch(technology.id)}>{available?"Research":"Locked"}</button>}
        </div>
      </article>;
    })}</div>
  </div>;
}

function Placeholder({ title, description }: { title: string; description: string }) {
  return <div className="placeholder-panel"><span className="placeholder-icon">◈</span><h1>{title}</h1><p>{description}</p><span className="coming-soon">PLANNED FOR A FUTURE MILESTONE</span></div>;
}
