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
    if (!id || set.has(id)) issues.push({ code: "duplicate-id", path, message: `Missing or duplicate ID "${id}".` });
    set.add(id);
  };

  catalogue.resources.forEach((resource, index) => {
    const path = `resources[${index}]`;
    addUnique(resource.id, `${path}.id`, resourceIds);
    if (!resource.name || !Number.isFinite(resource.basePrice) || resource.basePrice < 0 || !Number.isInteger(resource.stackLimit) || resource.stackLimit <= 0) {
      issues.push({ code: "invalid-value", path, message: "Resource requires a name, non-negative price and positive integer stack limit." });
    }
  });

  catalogue.machines.forEach((machine, index) => {
    const path = `machines[${index}]`;
    addUnique(machine.id, `${path}.id`, machineIds);
    if (!machine.name || !Number.isInteger(machine.unlockLevel) || machine.unlockLevel < 1 || !Number.isFinite(machine.buildCost) || machine.buildCost < 0 || !Number.isFinite(machine.powerDemandMw) || machine.powerDemandMw < 0 || !Number.isFinite(machine.maintenancePerMinute) || machine.maintenancePerMinute < 0) {
      issues.push({ code: "invalid-value", path, message: "Machine has invalid identity, unlock level or operating values." });
    }
    const portIds = new Set<string>();
    machine.ports.forEach((port, portIndex) => {
      const portPath = `${path}.ports[${portIndex}]`;
      addUnique(port.id, `${portPath}.id`, portIds);
      if (!Number.isFinite(port.ratePerSecond) || port.ratePerSecond <= 0 || port.accepts.length === 0) {
        issues.push({ code: "invalid-value", path: portPath, message: "Ports need accepted resources and a positive transfer rate." });
      }
      port.accepts.forEach((resourceId) => {
        const resource = catalogue.resources.find((item) => item.id === resourceId);
        if (!resource) issues.push({ code: "port-resource-mismatch", path: portPath, message: `Unknown port resource "${resourceId}".` });
        else if (port.form !== "any" && port.form !== resource.form) issues.push({ code: "port-resource-mismatch", path: portPath, message: `Port form does not match resource "${resourceId}".` });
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
    if (machine) {
      [...recipe.inputs.map((amount) => ({ ...amount, direction: "input" as const })), ...recipe.outputs.map((amount) => ({ ...amount, direction: "output" as const }))].forEach((amount) => {
        if (!machine.ports.some((port) => port.direction === amount.direction && port.accepts.includes(amount.resourceId))) {
          issues.push({ code: "recipe-port-mismatch", path, message: `Machine "${machine.id}" has no ${amount.direction} port for "${amount.resourceId}".` });
        }
      });
    }
  });

  catalogue.machines.forEach((machine, index) => machine.recipeIds.forEach((recipeId) => {
    if (!recipeIds.has(recipeId)) issues.push({ code: "unknown-recipe", path: `machines[${index}].recipeIds`, message: `Unknown recipe "${recipeId}".` });
  }));

  const reachable = new Set(catalogue.resources.filter((resource) => resource.canBuy || resource.canExtract).map((resource) => resource.id));
  let changed = true;
  while (changed) {
    changed = false;
    catalogue.recipes.forEach((recipe) => {
      if (recipe.inputs.every((input) => reachable.has(input.resourceId))) {
        recipe.outputs.forEach((output) => {
          if (!reachable.has(output.resourceId)) {
            reachable.add(output.resourceId);
            changed = true;
          }
        });
      }
    });
  }
  catalogue.recipes.forEach((recipe, index) => recipe.inputs.forEach((input) => {
    if (!reachable.has(input.resourceId)) issues.push({ code: "unreachable-resource", path: `recipes[${index}].inputs`, message: `"${input.resourceId}" has no purchase, extraction or reachable production source.` });
  }));

  return issues;
}
