import type { Catalogue } from "./types";

export interface CatalogueIssue {
  code: "duplicate-id" | "invalid-value" | "unknown-resource" | "unknown-machine" | "unknown-recipe" | "recipe-machine-mismatch" | "port-resource-mismatch" | "recipe-port-mismatch" | "unreachable-resource";
  path: string;
  message: string;
}

export function validateCatalogue(catalogue: Catalogue): CatalogueIssue[] {
  const issues: CatalogueIssue[] = [];
  const resourceIds = new Set<string>();
  const machineIds = new Set<string>();
  const recipeIds = new Set<string>();

  const addUnique = (id: string, path: string, set: Set<string>) => {
    if (set.has(id)) issues.push({ code: "duplicate-id", path, message: `Duplicate ID "${id}".` });
    set.add(id);
  };

  catalogue.resources.forEach((resource, index) => {
    const path = `resources[${index}]`;
    addUnique(resource.id, `${path}.id`, resourceIds);
    if (!resource.id || !resource.name || !Number.isFinite(resource.basePrice) || resource.basePrice < 0 || !Number.isInteger(resource.stackLimit) || resource.stackLimit <= 0) {
      issues.push({ code: "invalid-value", path, message: "Resource requires an ID, name, non-negative price and positive integer stack limit." });
    }
  });

  catalogue.machines.forEach((machine, index) => {
    const path = `machines[${index}]`;
    addUnique(machine.id, `${path}.id`, machineIds);
    if (!machine.id || !machine.name || !Number.isInteger(machine.unlockLevel) || machine.unlockLevel < 1 || machine.buildCost < 0 || machine.powerDemandMw < 0 || machine.maintenancePerMinute < 0) {
      issues.push({ code: "invalid-value", path, message: "Machine has invalid identity, unlock level or operating values." });
    }
    machine.ports.forEach((port, portIndex) => {
      if (!port.id || !Number.isFinite(port.ratePerSecond) || port.ratePerSecond <= 0 || port.accepts.length === 0) {
        issues.push({ code: "invalid-value", path: `${path}.ports[${portIndex}]`, message: "Ports need an ID, accepted resources and a positive transfer rate." });
      }
      port.accepts.forEach((resourceId) => {
        if (!resourceIds.has(resourceId)) issues.push({ code: "port-resource-mismatch", path: `${path}.ports[${portIndex}]`, message: `Unknown port resource "${resourceId}".` });\n        const resource = catalogue.resources.find((item) => item.id === resourceId);\n        if (resource && port.form !== "any" && port.form !== resource.form) issues.push({ code: "port-resource-mismatch", path: `${path}.ports[${portIndex}]`, message: `Port form does not match resource "${resourceId}".` });
      });
    });
  });

  catalogue.recipes.forEach((recipe, index) => {
    const path = `recipes[${index}]`;
    addUnique(recipe.id, `${path}.id`, recipeIds);
    if (!machineIds.has(recipe.machineId)) issues.push({ code: "unknown-machine", path: `${path}.machineId`, message: `Unknown machine "${recipe.machineId}".` });
    if (!Number.isFinite(recipe.durationSeconds) || recipe.durationSeconds <= 0 || !Number.isFinite(recipe.powerDemandMw) || recipe.powerDemandMw < 0 || !Number.isInteger(recipe.unlockLevel) || recipe.unlockLevel < 1) {
      issues.push({ code: "invalid-value", path, message: "Recipe duration, power demand or unlock level is invalid." });
    }
    if (recipe.inputs.length === 0 || recipe.outputs.length === 0) issues.push({ code: "invalid-value", path, message: "Recipes need at least one input and one output." });
    [...recipe.inputs, ...recipe.outputs].forEach((amount) => {
      if (!resourceIds.has(amount.resourceId)) issues.push({ code: "unknown-resource", path, message: `Unknown resource "${amount.resourceId}".` });
      if (!Number.isFinite(amount.amount) || amount.amount <= 0) issues.push({ code: "invalid-value", path, message: "Recipe quantities must be positive finite numbers." });
    });
    const machine = catalogue.machines.find((item) => item.id === recipe.machineId);
    if (machine && !machine.recipeIds.includes(recipe.id)) issues.push({ code: "recipe-machine-mismatch", path, message: `Machine "${machine.id}" does not list recipe "${recipe.id}".` });
  });

  catalogue.machines.forEach((machine, index) => machine.recipeIds.forEach((recipeId) => {
    if (!recipeIds.has(recipeId)) issues.push({ code: "unknown-recipe", path: `machines[${index}].recipeIds`, message: `Unknown recipe "${recipeId}".` });
  }));

  const sourcedResources = new Set(catalogue.resources.filter((item) => item.canBuy || item.canExtract).map((item) => item.id));
  catalogue.recipes.forEach((recipe) => recipe.outputs.forEach((output) => sourcedResources.add(output.resourceId)));
  catalogue.recipes.forEach((recipe, index) => recipe.inputs.forEach((input) => {
    if (!sourcedResources.has(input.resourceId)) issues.push({ code: "unreachable-resource", path: `recipes[${index}].inputs`, message: `"${input.resourceId}" has no purchase, extraction or production source.` });
  }));

  return issues;
}
