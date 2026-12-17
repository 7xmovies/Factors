import { extendedMachines } from "./machines_extended";
import { machines as starterMachines } from "./machines";
import { extendedRecipes } from "./recipes_extended";
import { recipes as starterRecipes } from "./recipes";
import { extendedResources } from "./resources_extended";
import { resources as starterResources } from "./resources";
import { technologies } from "./technologies";
import { missions } from "./missions";
import { economy } from "./economy";
import { progression } from "./progression";
import { validateCatalogue } from "./validate";
import { validateProgression } from "./progression_validate";
import type { Catalogue } from "./types";

export const resources = [...starterResources, ...extendedResources];
export const recipes = [...starterRecipes, ...extendedRecipes];
const allMachines = [...starterMachines, ...extendedMachines];
export const machines = allMachines.map((machine) => ({
  ...machine,
  recipeIds: [...new Set([...machine.recipeIds, ...recipes.filter((recipe) => recipe.machineId === machine.id).map((recipe) => recipe.id)])]
}));
export const catalogue: Catalogue = { resources, machines, recipes };
export const catalogueIssues = validateCatalogue(catalogue);
export const progressionIssues = validateProgression(technologies, missions, machines, progression, economy, resources.map((resource) => resource.id));
export const isCatalogueValid = catalogueIssues.length === 0 && progressionIssues.length === 0;

if (!isCatalogueValid) {
  console.error("NODEWORKS content validation failed:", [...catalogueIssues, ...progressionIssues]);
}
