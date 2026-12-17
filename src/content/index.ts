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
import type { Catalogue, MachineDefinition, PortForm } from "./types";

export const resources = [...starterResources, ...extendedResources];
export const recipes = [...starterRecipes, ...extendedRecipes];
const resourceById = new Map(resources.map((resource) => [resource.id, resource]));
const allMachines = [...starterMachines, ...extendedMachines];
const withRecipePorts = (machine: MachineDefinition): MachineDefinition => {
  const related = recipes.filter((recipe) => recipe.machineId === machine.id);
  const existingKeys = new Set(machine.ports.flatMap((port) => port.accepts.map((resourceId) => `${port.direction}:${resourceId}`)));
  const derived = related.flatMap((recipe) => [
    ...recipe.inputs.map((amount) => ({ direction: "input" as const, resourceId: amount.resourceId, amount: amount.amount, duration: recipe.durationSeconds })),
    ...recipe.outputs.map((amount) => ({ direction: "output" as const, resourceId: amount.resourceId, amount: amount.amount, duration: recipe.durationSeconds }))
  ]).filter((port) => !existingKeys.has(`${port.direction}:${port.resourceId}`));
  const uniquePorts = new Map(derived.map((port) => [`${port.direction}:${port.resourceId}`, port]));
  return {
    ...machine,
    ports: [...machine.ports, ...[...uniquePorts.values()].map((port) => ({
      id: `${port.direction}-${port.resourceId}`,
      direction: port.direction,
      accepts: [port.resourceId],
      form: (resourceById.get(port.resourceId)?.form ?? "any") as PortForm,
      ratePerSecond: port.amount / port.duration
    }))]
  };
};
export const machines = allMachines.map((machine) => {
  const relatedRecipes = recipes.filter((recipe) => recipe.machineId === machine.id);
  return {
    ...withRecipePorts(machine),
    recipeIds: [...new Set([...machine.recipeIds, ...relatedRecipes.map((recipe) => recipe.id)])]
  };
});
export { technologies, missions, economy, progression };
export const catalogue: Catalogue = { resources, machines, recipes };
export const catalogueIssues = validateCatalogue(catalogue);
export const progressionIssues = validateProgression(technologies, missions, machines, progression, economy, resources.map((resource) => resource.id));
export const isCatalogueValid = catalogueIssues.length === 0 && progressionIssues.length === 0;

if (!isCatalogueValid) {
  console.error("NODEWORKS content validation failed:", [...catalogueIssues, ...progressionIssues]);
}
