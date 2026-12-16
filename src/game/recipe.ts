export interface RecipeIngredient {
  resourceId: string;
  amount: number;
}

export interface RecipeDefinition {
  id: string;
  name: string;
  industryId: string;
  machineId: string;
  durationSeconds: number;
  inputs: RecipeIngredient[];
  outputs: RecipeIngredient[];
  energyPerCycle: number;
  unlockTechnologyId?: string;
}
