import { machines } from "./machines";
import { recipes } from "./recipes";
import { resources } from "./resources";
import { validateCatalogue } from "./validate";
import type { Catalogue } from "./types";

export const catalogue: Catalogue = { resources, machines, recipes };
export const catalogueIssues = validateCatalogue(catalogue);
export const isCatalogueValid = catalogueIssues.length === 0;

if (!isCatalogueValid) {
  console.error("NODEWORKS catalogue validation failed:", catalogueIssues);
}
