import type { EconomyDefinition, MachineDefinition, MissionDefinition, ProgressionDefinition, TechnologyDefinition } from "./types";

export interface ProgressionIssue { code: string; path: string; message: string; }

function findCycles<T extends { id: string; prerequisites: string[] }>(items: T[], kind: string): ProgressionIssue[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const reported = new Set<string>();
  const issues: ProgressionIssue[] = [];

  const visit = (id: string, trail: string[]) => {
    if (visiting.has(id)) {
      const cycleStart = trail.indexOf(id);
      const cycle = [...trail.slice(cycleStart), id].join(" -> ");
      if (!reported.has(cycle)) {
        reported.add(cycle);
        issues.push({ code: "dependency-cycle", path: kind, message: `Dependency cycle: ${cycle}.` });
      }
      return;
    }
    if (visited.has(id)) return;
    const item = byId.get(id);
    if (!item) return;
    visiting.add(id);
    item.prerequisites.forEach((dependency) => visit(dependency, [...trail, id]));
    visiting.delete(id);
    visited.add(id);
  };

  items.forEach((item) => visit(item.id, []));
  return issues;
}

export function validateProgression(
  technologies: TechnologyDefinition[],
  missions: MissionDefinition[],
  machines: MachineDefinition[],
  progression: ProgressionDefinition,
  economy: EconomyDefinition,
  resourceIds: string[] = []
): ProgressionIssue[] {
  const issues: ProgressionIssue[] = [];
  const techIds = new Set<string>();
  const missionIds = new Set<string>();
  const machineIds = new Set(machines.map((machine) => machine.id));
  const resourceIdSet = new Set(resourceIds);
  const checkUnique = (id: string, path: string, set: Set<string>) => {
    if (!id || set.has(id)) issues.push({ code: "duplicate-id", path, message: `Missing or duplicate ID "${id}".` });
    set.add(id);
  };

  technologies.forEach((tech, index) => {
    const path = `technologies[${index}]`;
    checkUnique(tech.id, `${path}.id`, techIds);
    if (!Number.isInteger(tech.unlockLevel) || tech.unlockLevel < 1 || !Number.isInteger(tech.researchCost) || tech.researchCost < 0) {
      issues.push({ code: "invalid-value", path, message: "Technology cost and unlock level must be non-negative integers." });
    }
    tech.unlocksMachines.forEach((id) => {
      const machine = machines.find((item) => item.id === id);
      if (!machine) issues.push({ code: "unknown-machine", path, message: `Unknown unlocked machine "${id}".` });
      else if (tech.unlockLevel > machine.unlockLevel) issues.push({ code: "unlock-level-conflict", path, message: `Technology unlock level exceeds machine "${id}" level.` });
    });
  });
  technologies.forEach((tech, index) => tech.prerequisites.forEach((id) => {
    if (!techIds.has(id)) issues.push({ code: "unknown-technology", path: `technologies[${index}].prerequisites`, message: `Unknown prerequisite "${id}".` });
  }));
  issues.push(...findCycles(technologies, "technologies"));

  missions.forEach((mission, index) => {
    const path = `missions[${index}]`;
    checkUnique(mission.id, `${path}.id`, missionIds);
    if (!Number.isInteger(mission.chapter) || mission.chapter < 1 || !Number.isInteger(mission.unlockLevel) || mission.unlockLevel < 1 || mission.objectives.length === 0) {
      issues.push({ code: "invalid-value", path, message: "Mission needs a valid chapter, level and at least one objective." });
    }
    if (!Number.isInteger(mission.rewards.credits) || mission.rewards.credits < 0 || !Number.isInteger(mission.rewards.experience) || mission.rewards.experience < 0) {
      issues.push({ code: "invalid-reward", path: `${path}.rewards`, message: "Mission rewards must be non-negative integer values." });
    }
    mission.objectives.forEach((objective, objectiveIndex) => {
      if (!objective.targetId || !Number.isFinite(objective.amount) || objective.amount <= 0) issues.push({ code: "invalid-objective", path: `${path}.objectives[${objectiveIndex}]`, message: "Objective target and amount must be valid." });
      if (resourceIds.length > 0 && ["produce", "sell", "deliver"].includes(objective.type) && !resourceIdSet.has(objective.targetId)) {
        issues.push({ code: "unknown-resource", path: `${path}.objectives[${objectiveIndex}]`, message: `Unknown mission resource "${objective.targetId}".` });
      }
    });
    mission.rewards.unlockTechnologyIds.forEach((id) => {
      if (!technologies.some((technology) => technology.id === id)) issues.push({ code: "unknown-technology", path: `${path}.rewards`, message: `Unknown reward technology "${id}".` });
    });
  });
  missions.forEach((mission, index) => mission.prerequisites.forEach((id) => {
    if (!missionIds.has(id)) issues.push({ code: "unknown-mission", path: `missions[${index}].prerequisites`, message: `Unknown mission prerequisite "${id}".` });
  }));
  issues.push(...findCycles(missions, "missions"));

  const levels = progression.levels;
  if (levels.length !== progression.maximumDefinedLevel) issues.push({ code: "level-count", path: "progression.levels", message: "Level table must define every level up to maximumDefinedLevel." });
  levels.forEach((level, index) => {
    if (level.level !== index + 1 || !Number.isInteger(level.experienceRequired) || level.experienceRequired < 0 || (index > 0 && level.experienceRequired <= levels[index - 1].experienceRequired)) {
      issues.push({ code: "invalid-level-sequence", path: `progression.levels[${index}]`, message: "Levels must be sequential with strictly increasing integer experience thresholds." });
    }
  });
  const anti = progression.antiFarming;
  if (!Number.isInteger(anti.diminishingReturnsAfterRepeatedActions) || anti.diminishingReturnsAfterRepeatedActions < 1 || anti.repeatRewardMultiplier < 0 || anti.repeatRewardMultiplier > 1 || anti.resetWindowHours <= 0) {
    issues.push({ code: "invalid-anti-farming", path: "progression.antiFarming", message: "Anti-farming settings are outside valid ranges." });
  }
  if (!Number.isInteger(economy.startingBalance) || economy.startingBalance < 0 || economy.marketUpdateIntervalSeconds <= 0 || economy.maximumPriceChangePercent <= 0 || economy.maximumPriceChangePercent > 100 || economy.minimumSellPriceMultiplier <= 0 || economy.maximumSellPriceMultiplier < economy.minimumSellPriceMultiplier || economy.defaultAutoSaleReserve < 0) {
    issues.push({ code: "invalid-economy", path: "economy", message: "Economy starting balance or bounded price rules are invalid." });
  }
  if (!economy.rules.useIntegerCredits || !economy.rules.requireSufficientFunds || !economy.rules.settleElectricityByMwh || !economy.rules.protectReservedInventory || !economy.rules.autoSaleRequiresExplicitOptIn) {
    issues.push({ code: "unsafe-economy-rule", path: "economy.rules", message: "Core economy safety rules must remain enabled." });
  }
  return issues;
}
