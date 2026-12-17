import { TECHNOLOGIES } from "../content/technologies";

export interface ResearchState {
  points: number;
  unlockedTechnologyIds: string[];
}

export function createResearchState(): ResearchState {
  return { points: 0, unlockedTechnologyIds: ["basic_industry", "solar_generation"] };
}

export function awardResearchPoints(state: ResearchState, amount: number): ResearchState {
  const points = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (points <= 0) return state;
  return { ...state, points: state.points + points };
}

export function canResearchTechnology(state: ResearchState, technologyId: string): boolean {
  const technology = TECHNOLOGIES.find((item) => item.id === technologyId);
  if (!technology || state.unlockedTechnologyIds.includes(technologyId)) return false;
  return technology.requires.every((id) => state.unlockedTechnologyIds.includes(id)) && state.points >= technology.cost;
}

export function researchTechnology(state: ResearchState, technologyId: string): ResearchState {
  if (!canResearchTechnology(state, technologyId)) return state;
  const technology = TECHNOLOGIES.find((item) => item.id === technologyId)!;
  return {
    points: state.points - technology.cost,
    unlockedTechnologyIds: [...state.unlockedTechnologyIds, technologyId],
  };
}

export function getResearchBonuses(state: ResearchState) {
  return state.unlockedTechnologyIds.reduce((bonus, id) => {
    const technology = TECHNOLOGIES.find((item) => item.id === id);
    return {
      productionBonusPercent: bonus.productionBonusPercent + (technology?.productionBonusPercent ?? 0),
      powerEfficiencyPercent: bonus.powerEfficiencyPercent + (technology?.powerEfficiencyPercent ?? 0),
    };
  }, { productionBonusPercent: 0, powerEfficiencyPercent: 0 });
}
