import type { EconomyDefinition, MachineDefinition, MissionDefinition, ProgressionDefinition, TechnologyDefinition } from "./types";

export interface ProgressionIssue { code: string; path: string; message: string; }

export function validateProgression(
  technologies: TechnologyDefinition[],
  missions: MissionDefinition[],
  machines: MachineDefinition[],
  progression: ProgressionDefinition,
  economy: EconomyDefinition
): ProgressionIssue[] {
  const issues: ProgressionIssue[] = [];
  const techIds = new Set<string>();
  const missionIds = new Set<string>();
  const machineIds = new Set(machines.map((machine) => machine.id));
  const checkUnique = (id: string, path: string, set: Set<string>) => {
    if (!id || set.has(id)) issues.push({ code: "duplicate-id", path, message: `Missing or duplicate ID "${id}".` });
    set.add(id);
  };

  technologies.forEach((tech, index) => {
    const path = `technologies[${index}]`;
    checkUnique(tech.id, `${path}.id`, techIds);
    if (tech.researchCost < 0 || tech.unlockLevel < 1) issues.push({ code: "invalid-value", path, message: "Technology cost and unlock level are invalid." });
    tech.unlocksMachines.forEach((id) => { if (!machineIds.has(id)) issues.push({ code: "unknown-machine", path, message: `Unknown unlocked machine "${id}".` }); });
  });
  technologies.forEach((tech, index) => tech.prerequisites.forEach((id) => {
    if (!techIds.has(id)) issues.push({ code: "unknown-technology", path: `technologies[${index}].prerequisites`, message: `Unknown prerequisite "${id}".` });
    if (id === tech.id) issues.push({ code: "dependency-cycle", path: `technologies[${index}].prerequisites`, message: "Technology cannot depend on itself." });
  }));

  missions.forEach((mission, index) => {
    const path = `missions[${index}]`;
    checkUnique(mission.id, `${path}.id`, missionIds);
    if (mission.chapter < 1 || mission.unlockLevel < 1 || mission.objectives.length === 0) issues.push({ code: "invalid-value", path, message: "Mission needs a valid chapter, level and at least one objective." });
  });
  missions.forEach((mission, index) => mission.prerequisites.forEach((id) => {
    if (!missionIds.has(id)) issues.push({ code: "unknown-mission", path: `missions[${index}].prerequisites`, message: `Unknown mission prerequisite "${id}".` });
    if (id === mission.id) issues.push({ code: "dependency-cycle", path: `missions[${index}].prerequisites`, message: "Mission cannot depend on itself." });
  }));

  const levels = progression.levels;
  if (levels.length !== progression.maximumDefinedLevel) issues.push({ code: "level-count", path: "progression.levels", message: "Level table must define every level up to maximumDefinedLevel." });
  levels.forEach((level, index) => {
    if (level.level !== index + 1 || level.experienceRequired < 0 || (index > 0 && level.experienceRequired <= levels[index - 1].experienceRequired)) {
      issues.push({ code: "invalid-level-sequence", path: `progression.levels[${index}]`, message: "Levels must be sequential with strictly increasing experience thresholds." });
    }
  });
  if (!Number.isInteger(economy.startingBalance) || economy.startingBalance < 0 || economy.maximumPriceChangePercent <= 0 || economy.minimumSellPriceMultiplier <= 0 || economy.maximumSellPriceMultiplier < economy.minimumSellPriceMultiplier) {
    issues.push({ code: "invalid-economy", path: "economy", message: "Economy starting balance or bounded price rules are invalid." });
  }

  return issues;
}
