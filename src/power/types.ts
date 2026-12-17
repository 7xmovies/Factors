export interface PowerSettings {
  gridImportEnabled: boolean;
  gridExportEnabled: boolean;
  importLimitMw: number;
  exportLimitMw: number;
  importPricePerMwh: number;
  exportPricePerMwh: number;
  batteryReservePercent: number;
}

export interface PowerRuntimeState {
  elapsedSeconds: number;
  solarGenerationMw: number;
  windGenerationMw: number;
  batteryDischargeMw: number;
  batteryChargeMw: number;
  gridImportMw: number;
  gridExportMw: number;
  totalGenerationMw: number;
  totalDemandMw: number;
  servedDemandMw: number;
  shortageMw: number;
  batteryEnergyMwh: Record<string, number>;
  importedEnergyMwh: number;
  exportedEnergyMwh: number;
  electricityCost: number;
  electricityRevenue: number;
}

export interface PowerDispatchResult {
  state: PowerRuntimeState;
  poweredNodeIds: string[];
}

export const DEFAULT_POWER_SETTINGS: PowerSettings = {
  gridImportEnabled: false,
  gridExportEnabled: false,
  importLimitMw: 20,
  exportLimitMw: 10,
  importPricePerMwh: 120,
  exportPricePerMwh: 60,
  batteryReservePercent: 20
};

export function createPowerRuntimeState(): PowerRuntimeState {
  return {
    elapsedSeconds: 0,
    solarGenerationMw: 0,
    windGenerationMw: 0,
    batteryDischargeMw: 0,
    batteryChargeMw: 0,
    gridImportMw: 0,
    gridExportMw: 0,
    totalGenerationMw: 0,
    totalDemandMw: 0,
    servedDemandMw: 0,
    shortageMw: 0,
    batteryEnergyMwh: {},
    importedEnergyMwh: 0,
    exportedEnergyMwh: 0,
    electricityCost: 0,
    electricityRevenue: 0
  };
}
