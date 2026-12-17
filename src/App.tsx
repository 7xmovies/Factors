import { useEffect, useMemo, useRef, useState } from "react";
import { economy as economyConfig, machines, progression, resources } from "./content";
import { useGraphStore } from "./graph/store";
import { createSimulationState } from "./simulation/types";
import { tickSimulation } from "./simulation/engine";
import { dispatchPower } from "./power/engine";
import FactoryWorkspace from "./FactoryWorkspace";
import PowerWorkspace from "./PowerWorkspace";
import MarketWorkspace from "./MarketWorkspace";
import ManagementWorkspace from "./ManagementWorkspace";
import { getPowerNetworkStatus, removePowerNodeConnections } from "./power/network";
import { createPowerRuntimeState, DEFAULT_POWER_SETTINGS } from "./power/types";
import type { PowerSettings } from "./power/types";
import { availableImportCredits, createEconomyState, formatCreditBalance, settleElectricity } from "./economy/types";
import type { EconomyState } from "./economy/types";
import { buyResource, configureAutoSell, deliverWarehouseStock, getSellableMachineInventory, runAutomaticSales, sellResource, setAutoSellEnabled } from "./economy/market";

type Screen = "factory" | "power" | "market" | "management";

const navigation: { id: Screen; label: string; icon: string }[] = [
  { id: "factory", label: "Factory", icon: "▦" },
  { id: "power", label: "Power House", icon: "ϟ" },
  { id: "market", label: "Market", icon: "¤" },
  { id: "management", label: "Management", icon: "⌂" }
];

const POWER_EQUIPMENT_IDS = new Set(["solar_panel", "solar_farm", "wind_turbine", "battery_bank"]);
const machineById = new Map(machines.map((m) => [m.id, m]));

function App() {
  const [screen, setScreen] = useState<Screen>("factory");
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulation, setSimulation] = useState(createSimulationState);
  const [powerSettings, setPowerSettings] = useState<PowerSettings>(DEFAULT_POWER_SETTINGS);
  const [powerRuntimeState, setPowerRuntimeState] = useState(createPowerRuntimeState);
  const [economyState, setEconomyState] = useState(() => createEconomyState(economyConfig.startingBalance));
  const [experience, setExperience] = useState(0);
  const [claimedMissionIds, setClaimedMissionIds] = useState<string[]>([]);
  const [marketResourceId, setMarketResourceId] = useState("iron_ore");
  const [marketQuantity, setMarketQuantity] = useState("10");
  const [marketSource, setMarketSource] = useState("warehouse");
  const [marketTargetNode, setMarketTargetNode] = useState("");
  const [marketNotice, setMarketNotice] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const graph = useGraphStore((state) => state.graph);
  const lastError = useGraphStore((state) => state.lastError);
  const addMachine = useGraphStore((state) => state.addMachine);
  const connect = useGraphStore((state) => state.connect);
  const disconnectEdge = useGraphStore((state) => state.disconnectEdge);
  const deleteNode = useGraphStore((state) => state.deleteNode);
  const toggleEnabled = useGraphStore((state) => state.toggleEnabled);
  const moveNode = useGraphStore((state) => state.move);
  const clearError = useGraphStore((state) => state.clearError);

  const graphRef = useRef(graph);
  const simulationRef = useRef(simulation);
  const powerRef = useRef(powerRuntimeState);
  const economyRef = useRef<EconomyState>(economyState);
  const powerSettingsRef = useRef(powerSettings);
  graphRef.current = graph;
  simulationRef.current = simulation;
  powerRef.current = powerRuntimeState;
  economyRef.current = economyState;
  powerSettingsRef.current = powerSettings;

  useEffect(() => {
    if (!simulationRunning) return;
    const timer = window.setInterval(() => {
      const currentGraph = graphRef.current;
      const previousPower = powerRef.current;
      const account = economyRef.current;
      const settings = powerSettingsRef.current;
      const powerNodeIds = currentGraph.nodes
        .filter((node) => POWER_EQUIPMENT_IDS.has(node.machineId))
        .map((node) => node.id);
      const network = getPowerNetworkStatus(powerNodeIds);
      const dispatchSettings = {
        ...settings,
        gridImportEnabled: settings.gridImportEnabled && network.gridImportConnected,
        gridExportEnabled: settings.gridExportEnabled && network.gridExportConnected
      };
      const dispatch = dispatchPower(currentGraph, simulationRef.current, previousPower, 0.25, dispatchSettings, {
        availableImportCredits: availableImportCredits(account),
        connectedPowerNodeIds: network.connectedEquipmentIds
      });
      const importedDelta = Math.max(0, dispatch.state.importedEnergyMwh - previousPower.importedEnergyMwh);
      const exportedDelta = Math.max(0, dispatch.state.exportedEnergyMwh - previousPower.exportedEnergyMwh);
      const tick = Math.round(dispatch.state.elapsedSeconds * 4);
      const settlement = settleElectricity(
        account,
        importedDelta,
        exportedDelta,
        settings.importPricePerMwh,
        settings.exportPricePerMwh,
        tick
      );
      economyRef.current = settlement.state;
      powerRef.current = dispatch.state;
      const nextSimulation = tickSimulation(currentGraph, simulationRef.current, 0.25, { poweredNodeIds: dispatch.poweredNodeIds });
      const automaticSales = runAutomaticSales(settlement.state, currentGraph, nextSimulation, tick);
      simulationRef.current = automaticSales.simulation;
      economyRef.current = automaticSales.state;
      setEconomyState(automaticSales.state);
      setPowerRuntimeState(dispatch.state);
      setSimulation(automaticSales.simulation);
    }, 250);
    return () => window.clearInterval(timer);
  }, [simulationRunning]);

  const placedMachines = useMemo(
    () => graph.nodes.map((node) => ({ node, machine: machineById.get(node.machineId) })).filter((item) => item.machine),
    [graph.nodes]
  );
  const powerEquipment = useMemo(
    () => machines.filter((machine) => POWER_EQUIPMENT_IDS.has(machine.id)),
    []
  );
  const powerNodes = useMemo(
    () => placedMachines.filter(({ machine }) => machine?.sector === "power"),
    [placedMachines]
  );

  const totalProducedUnits = useMemo(
    () => Object.values(simulation.produced).reduce((sum, val) => sum + val, 0),
    [simulation.produced]
  );
  const totalSiteStock = useMemo(() => {
    let total = 0;
    for (const amt of Object.values(economyState.warehouseInventory)) total += amt;
    for (const nodeInv of Object.values(simulation.inventory)) {
      for (const amt of Object.values(nodeInv)) total += amt;
    }
    return total;
  }, [economyState.warehouseInventory, simulation.inventory]);

  const currentLevel = useMemo(() => {
    let active = progression.levels[0];
    for (const lvl of progression.levels) {
      if (experience >= lvl.experienceRequired) active = lvl;
      else break;
    }
    return active;
  }, [experience]);

  const buildPowerEquipment = (machineId: string) => {
    const index = powerNodes.length;
    const isBattery = machineId === "battery_bank";
    const position = isBattery
      ? { x: 360, y: 360 + (index % 3) * 190 }
      : { x: 40 + (index % 2) * 240, y: 230 + Math.floor(index / 2) * 210 };
    addMachine(machineId, position);
  };

  const marketResource = resources.find((resource) => resource.id === marketResourceId) ?? resources[0]!;
  const marketAmount = Number(marketQuantity);

  const updateAutoSellPolicy = (resourceId: string, patch: { enabled?: boolean; reserveQuantity?: number; minimumPrice?: number }) => {
    const updated = configureAutoSell(economyRef.current, resourceId, patch);
    economyRef.current = updated;
    setEconomyState(updated);
  };

  const toggleAutomaticSelling = () => {
    const updated = setAutoSellEnabled(economyRef.current, !economyRef.current.autoSellEnabled);
    economyRef.current = updated;
    setEconomyState(updated);
  };

  const performMarketBuy = () => {
    const tick = Math.floor(simulation.elapsedSeconds * 4) + economyState.ledger.length + 1;
    const result = buyResource(economyRef.current, marketResourceId, marketAmount, tick);
    if (!result.ok) {
      setMarketNotice({ kind: "error", message: result.error });
      return;
    }
    economyRef.current = result.state;
    setEconomyState(result.state);
    setMarketNotice({
      kind: "success",
      message: `Purchased ${marketAmount.toFixed(2)} ${marketResource.name} for ₡${result.totalCredits.toFixed(2)}. Stock is now in the central warehouse.`
    });
  };

  const performMarketSell = () => {
    const tick = Math.floor(simulation.elapsedSeconds * 4) + economyState.ledger.length + 1;
    const liveAvailable = marketSource === "warehouse"
      ? (economyRef.current.warehouseInventory[marketResourceId] ?? 0)
      : getSellableMachineInventory(
        { ...graph, nodes: graph.nodes.filter((node) => node.id === marketSource) },
        simulationRef.current,
        marketResourceId
      );
    const result = sellResource(economyRef.current, marketResourceId, marketAmount, liveAvailable, tick, marketSource);
    if (!result.ok) {
      setMarketNotice({ kind: "error", message: result.error });
      return;
    }
    if (marketSource !== "warehouse") {
      const nodeInventory = { ...(simulationRef.current.inventory[marketSource] ?? {}) };
      nodeInventory[marketResourceId] = Math.max(0, (nodeInventory[marketResourceId] ?? 0) - marketAmount);
      if (nodeInventory[marketResourceId] <= 1e-9) delete nodeInventory[marketResourceId];
      const nextSimulation = {
        ...simulationRef.current,
        inventory: { ...simulationRef.current.inventory, [marketSource]: nodeInventory }
      };
      simulationRef.current = nextSimulation;
      setSimulation(nextSimulation);
    }
    economyRef.current = result.state;
    setEconomyState(result.state);
    setMarketNotice({
      kind: "success",
      message: `Sold ${marketAmount.toFixed(2)} ${marketResource.name} for ₡${result.totalCredits.toFixed(2)}.`
    });
  };

  const performWarehouseDelivery = () => {
    const target = graph.nodes.find((node) => node.id === marketTargetNode);
    const machine = target ? machineById.get(target.machineId) : undefined;
    if (!target || !machine || !machine.ports.some((port) => port.direction === "input" && port.accepts.includes(marketResourceId))) {
      setMarketNotice({ kind: "error", message: "Choose a machine with a compatible input port for this resource." });
      return;
    }
    const current = simulationRef.current.inventory[target.id]?.[marketResourceId] ?? 0;
    if (current + marketAmount > 1000 + 1e-9) {
      setMarketNotice({ kind: "error", message: "The machine's local storage cannot fit that delivery." });
      return;
    }
    const delivery = deliverWarehouseStock(economyRef.current, marketResourceId, marketAmount, target.id);
    if (!delivery.ok) {
      setMarketNotice({ kind: "error", message: delivery.error });
      return;
    }
    const nextSimulation = {
      ...simulationRef.current,
      inventory: {
        ...simulationRef.current.inventory,
        [target.id]: { ...(simulationRef.current.inventory[target.id] ?? {}), [marketResourceId]: current + marketAmount }
      }
    };
    economyRef.current = delivery.state;
    simulationRef.current = nextSimulation;
    setEconomyState(delivery.state);
    setSimulation(nextSimulation);
    setMarketNotice({
      kind: "success",
      message: `Delivered ${marketAmount.toFixed(2)} ${marketResource.name} to ${machine.name} (${target.id}).`
    });
  };

  const handleClaimMission = (missionId: string, credits: number, xp: number) => {
    if (claimedMissionIds.includes(missionId)) return;
    const rewardMilli = Math.round(credits * 1000);
    const nextEconomy: EconomyState = {
      ...economyRef.current,
      balanceMilliCredits: economyRef.current.balanceMilliCredits + rewardMilli,
      lifetimeIncomeMilliCredits: economyRef.current.lifetimeIncomeMilliCredits + rewardMilli
    };
    economyRef.current = nextEconomy;
    setEconomyState(nextEconomy);
    setExperience((prev) => prev + xp);
    setClaimedMissionIds((prev) => [...prev, missionId]);
  };

  const netEnergyMwh = powerRuntimeState.exportedEnergyMwh - powerRuntimeState.importedEnergyMwh;
  const netPowerAccountMilli = economyState.lifetimeElectricityIncomeMilliCredits - economyState.lifetimeElectricityExpenseMilliCredits;

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setScreen("factory")} aria-label="Go to factory workspace">
          <span className="brand-mark">N</span>
          <span className="brand-copy">
            <strong>NODEWORKS</strong>
            <small>INDUSTRIAL NETWORK</small>
          </span>
        </button>
        <div className="status-strip" aria-label="Factory status">
          <div className="status-item balance">
            <span className="status-icon">₡</span>
            <span><small>BALANCE</small><strong>{formatCreditBalance(economyState.balanceMilliCredits)}</strong></span>
          </div>
          <div className="status-item">
            <span className="status-icon power-icon">ϟ</span>
            <span><small>POWER LOAD</small><strong>{powerRuntimeState.servedDemandMw.toFixed(1)} / {powerRuntimeState.totalDemandMw.toFixed(1)} MW</strong></span>
          </div>
          <div className="status-item generation">
            <span className="status-icon">ϟ</span>
            <span><small>POWER GEN</small><strong>{powerRuntimeState.totalGenerationMw.toFixed(1)} MW</strong></span>
          </div>
          <div className="status-item totals-chip">
            <span className="status-icon">Σ</span>
            <span><small>TOTAL OUTPUT</small><strong>{totalProducedUnits.toFixed(1)} ({totalSiteStock.toFixed(1)} stock)</strong></span>
          </div>
          <span className={`preview-label ${simulationRunning ? "simulation-live" : ""}`}>
            {simulationRunning ? "SIMULATION RUNNING" : "SIMULATION PAUSED"}
          </span>
        </div>
        <button className="mobile-menu" onClick={() => setLibraryOpen((open) => !open)} aria-label="Toggle machine library">☰</button>
      </header>

      <nav className="workspace-nav" aria-label="Main workspaces">
        {navigation.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${screen === item.id ? "active" : ""}`}
            onClick={() => { setScreen(item.id); setLibraryOpen(false); }}
            aria-current={screen === item.id ? "page" : undefined}
          >
            <span className="nav-icon">{item.icon}</span>{item.label}
          </button>
        ))}
        <div className="nav-spacer" />
        <span className="chapter-tag">
          CHAPTER {String(currentLevel.chapter).padStart(2, "0")} <b>·</b> {currentLevel.title.toUpperCase()}
        </span>
      </nav>

      {screen === "factory" ? (
        <FactoryWorkspace
          graph={graph}
          simulation={simulation}
          simulationRunning={simulationRunning}
          lastError={lastError}
          libraryOpen={libraryOpen}
          selectedNodeId={selectedNodeId}
          onSetLibraryOpen={setLibraryOpen}
          onToggleSimulation={() => setSimulationRunning((running) => !running)}
          onSelectNode={setSelectedNodeId}
          onAddMachine={addMachine}
          onConnect={connect}
          onDisconnectEdge={disconnectEdge}
          onDeleteNode={deleteNode}
          onToggleEnabled={toggleEnabled}
          onMoveNode={moveNode}
          onClearError={clearError}
          onGoToPowerHouse={() => setScreen("power")}
        />
      ) : screen === "power" ? (
        <section className="management-screen power-house-screen">
          <div className="screen-heading">
            <div>
              <small className="eyebrow">FACTORY POWER MANAGEMENT</small>
              <h1>Power House</h1>
              <p>Generate, store, import and export electricity for the entire factory.</p>
            </div>
            <span className="phase-pill">{simulationRunning ? "LIVE DISPATCH" : "DISPATCH STANDBY"}</span>
          </div>
          <PowerWorkspace
            nodes={powerNodes}
            equipment={powerEquipment}
            powerRuntimeState={powerRuntimeState}
            simulationRunning={simulationRunning}
            onInstall={buildPowerEquipment}
            onToggle={toggleEnabled}
            onMoveNode={moveNode}
            onDelete={(nodeId) => { removePowerNodeConnections(nodeId); deleteNode(nodeId); }}
          />
          <div className="metric-grid">
            <Metric
              label="Renewable generation"
              value={`${(powerRuntimeState.solarGenerationMw + powerRuntimeState.windGenerationMw).toFixed(1)} MW`}
              detail={`Solar ${powerRuntimeState.solarGenerationMw.toFixed(1)} · Wind ${powerRuntimeState.windGenerationMw.toFixed(1)} MW`}
            />
            <Metric
              label="Factory demand"
              value={`${powerRuntimeState.totalDemandMw.toFixed(1)} MW`}
              detail={`${powerRuntimeState.servedDemandMw.toFixed(1)} MW supplied`}
            />
            <Metric
              label="Grid import"
              value={`${powerRuntimeState.gridImportMw.toFixed(1)} MW`}
              detail={`₡${powerRuntimeState.electricityCost.toFixed(2)} lifetime cost · ${powerRuntimeState.importedEnergyMwh.toFixed(4)} MWh`}
            />
            <Metric
              label="Grid export"
              value={`${powerRuntimeState.gridExportMw.toFixed(1)} MW`}
              detail={`₡${powerRuntimeState.electricityRevenue.toFixed(2)} lifetime revenue · ${powerRuntimeState.exportedEnergyMwh.toFixed(4)} MWh`}
            />
          </div>
          <div className="power-flow-panel">
            <div className="power-flow-heading">
              <div><small className="eyebrow">LIVE ELECTRICAL BALANCE</small><h2>{powerRuntimeState.shortageMw > 0.001 ? "Power shortage detected" : "Power network balanced"}</h2></div>
              <span className={powerRuntimeState.shortageMw > 0.001 ? "power-warning" : "power-ok"}>{powerRuntimeState.shortageMw.toFixed(2)} MW SHORTAGE</span>
            </div>
            <div className="power-flow-grid">
              <div><small>GENERATION</small><strong>{powerRuntimeState.totalGenerationMw.toFixed(2)} MW</strong></div>
              <div><small>BATTERY DISCHARGE</small><strong>{powerRuntimeState.batteryDischargeMw.toFixed(2)} MW</strong></div>
              <div><small>BATTERY CHARGE</small><strong>{powerRuntimeState.batteryChargeMw.toFixed(2)} MW</strong></div>
              <div><small>NET GRID ENERGY</small><strong>{netEnergyMwh >= 0 ? "+" : ""}{netEnergyMwh.toFixed(4)} MWh</strong></div>
            </div>
          </div>
          <div className="economy-overview-panel">
            <div className="economy-account-heading">
              <div><small className="eyebrow">FACTORY TREASURY</small><h2>Electricity account</h2></div>
              <strong>₡{formatCreditBalance(economyState.balanceMilliCredits)}</strong>
            </div>
            <div className="economy-account-metrics">
              <div><small>LIFETIME ELECTRICITY COST</small><strong>₡{formatCreditBalance(economyState.lifetimeElectricityExpenseMilliCredits)}</strong></div>
              <div><small>LIFETIME EXPORT INCOME</small><strong>₡{formatCreditBalance(economyState.lifetimeElectricityIncomeMilliCredits)}</strong></div>
              <div><small>NET POWER PROFIT / COST</small><strong>{netPowerAccountMilli < 0 ? "−" : "+"}₡{formatCreditBalance(Math.abs(netPowerAccountMilli))}</strong></div>
            </div>
            <div className="electricity-ledger">
              <div className="ledger-heading">
                <h3>Recent electricity transactions</h3>
                <span>{economyState.ledger.filter((entry) => entry.category === "electricity-import" || entry.category === "electricity-export").length} entries</span>
              </div>
              {economyState.ledger.filter((entry) => entry.category === "electricity-import" || entry.category === "electricity-export").length ? (
                economyState.ledger
                  .filter((entry) => entry.category === "electricity-import" || entry.category === "electricity-export")
                  .slice(0, 6)
                  .map((entry) => (
                    <div className="ledger-row" key={entry.id}>
                      <div>
                        <strong>{entry.category === "electricity-import" ? "Grid electricity imported" : "Electricity exported"}</strong>
                        <small>{entry.energyMwh.toFixed(6)} MWh · ₡{entry.unitPriceCreditsPerMwh}/MWh</small>
                      </div>
                      <strong className={entry.amountMilliCredits < 0 ? "ledger-expense" : "ledger-income"}>
                        {entry.amountMilliCredits < 0 ? "−" : "+"}₡{formatCreditBalance(Math.abs(entry.amountMilliCredits))}
                      </strong>
                    </div>
                  ))
              ) : (
                <p className="ledger-empty">No electricity transactions yet. Enable grid import or export and run the factory simulation to record settlements.</p>
              )}
            </div>
          </div>
          <div className="power-management-grid">
            <section className="power-control-card">
              <div className="power-card-heading"><div><small className="eyebrow">UTILITY CONNECTION</small><h2>External grid</h2></div><span>GRID</span></div>
              <p>Buy electricity when local generation and battery reserves cannot cover demand. Sell unused renewable surplus when export is enabled.</p>
              <div className="power-setting-row">
                <div><strong>Import electricity</strong><small>Limit {powerSettings.importLimitMw} MW · ₡{powerSettings.importPricePerMwh}/MWh</small></div>
                <button className={powerSettings.gridImportEnabled ? "power-toggle active" : "power-toggle"} onClick={() => setPowerSettings((value) => ({ ...value, gridImportEnabled: !value.gridImportEnabled }))}>
                  {powerSettings.gridImportEnabled ? "ON" : "OFF"}
                </button>
              </div>
              <div className="power-setting-row">
                <div><strong>Export surplus</strong><small>Limit {powerSettings.exportLimitMw} MW · ₡{powerSettings.exportPricePerMwh}/MWh</small></div>
                <button className={powerSettings.gridExportEnabled ? "power-toggle active" : "power-toggle"} onClick={() => setPowerSettings((value) => ({ ...value, gridExportEnabled: !value.gridExportEnabled }))}>
                  {powerSettings.gridExportEnabled ? "ON" : "OFF"}
                </button>
              </div>
            </section>
            <section className="power-control-card">
              <div className="power-card-heading"><div><small className="eyebrow">ENERGY STORAGE</small><h2>Battery system</h2></div><span>{powerNodes.filter(({ node }) => node.machineId === "battery_bank").length} BANKS</span></div>
              <p>Batteries absorb renewable surplus and discharge when production demand rises. A reserve protects stored energy.</p>
              <div className="power-setting-row">
                <div><strong>Reserve level</strong><small>{powerSettings.batteryReservePercent}% minimum charge</small></div>
                <div className="power-stepper">
                  <button onClick={() => setPowerSettings((value) => ({ ...value, batteryReservePercent: Math.max(0, value.batteryReservePercent - 5) }))} aria-label="Lower battery reserve">−</button>
                  <button onClick={() => setPowerSettings((value) => ({ ...value, batteryReservePercent: Math.min(100, value.batteryReservePercent + 5) }))} aria-label="Raise battery reserve">＋</button>
                </div>
              </div>
              {powerNodes.filter(({ node }) => node.machineId === "battery_bank").map(({ node }) => (
                <div className="battery-level" key={node.id}>
                  <div><strong>{node.id}</strong><span>{(powerRuntimeState.batteryEnergyMwh[node.id] ?? 0).toFixed(2)} / 20 MWh</span></div>
                  <div className="battery-track"><i style={{ width: `${Math.min(100, (powerRuntimeState.batteryEnergyMwh[node.id] ?? 0) / 20 * 100)}%` }} /></div>
                </div>
              ))}
              {!powerNodes.some(({ node }) => node.machineId === "battery_bank") && (
                <p className="power-empty">Install a Battery Bank below to store surplus energy on the Power House node canvas.</p>
              )}
            </section>
          </div>
          <div className="shared-node-list">
            <h2>Installed power infrastructure</h2>
            {powerNodes.length ? (
              powerNodes.map(({ node, machine }) => (
                <div key={node.id}>
                  {machine?.name}<span>{node.id} · {node.enabled ? "Enabled" : "Paused"}</span>
                </div>
              ))
            ) : (
              <p>Install a Solar Array below to start generating electricity.</p>
            )}
          </div>
        </section>
      ) : screen === "market" ? (
        <MarketWorkspace
          economyState={economyState}
          graph={graph}
          simulation={simulation}
          marketResourceId={marketResourceId}
          marketQuantity={marketQuantity}
          marketSource={marketSource}
          marketTargetNode={marketTargetNode}
          marketNotice={marketNotice}
          onChangeResourceId={(id) => { setMarketResourceId(id); setMarketNotice(null); }}
          onChangeQuantity={setMarketQuantity}
          onChangeSource={setMarketSource}
          onChangeTargetNode={setMarketTargetNode}
          onBuy={performMarketBuy}
          onSell={performMarketSell}
          onDeliver={performWarehouseDelivery}
          onToggleAutoSell={toggleAutomaticSelling}
          onUpdateAutoSellPolicy={updateAutoSellPolicy}
        />
      ) : (
        <ManagementWorkspace
          graph={graph}
          simulation={simulation}
          powerRuntimeState={powerRuntimeState}
          economyState={economyState}
          experience={experience}
          claimedMissionIds={claimedMissionIds}
          onClaimMission={handleClaimMission}
        />
      )}

      <footer className="bottom-bar">
        <span>NODEWORKS <b>GRAPH & SIMULATION ENGINE</b></span>
        <span>{graph.nodes.length} NODES · {graph.edges.length} EDGES · {totalProducedUnits.toFixed(0)} PRODUCED</span>
      </footer>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="metric-card">
      <small>{label}</small>
      <strong>{value}</strong>
      <span>{detail}</span>
    </article>
  );
}

export default App;
