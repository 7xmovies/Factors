import { describe, expect, it } from "vitest";
import { catalogue, isCatalogueValid } from "./index";
import { validateCatalogue } from "./validate";
import type { Catalogue } from "./types";

describe("starter content catalogue", () => {
  it("validates all starter resources, machines and recipes", () => {
    expect(isCatalogueValid).toBe(true);
    expect(catalogue.resources.length).toBeGreaterThanOrEqual(20);
    expect(catalogue.machines.length).toBeGreaterThanOrEqual(10);
    expect(catalogue.recipes.length).toBeGreaterThanOrEqual(8);
  });

  it("detects duplicate resource identifiers", () => {
    const invalid: Catalogue = {
      resources: [catalogue.resources[0], catalogue.resources[0]],
      machines: [],
      recipes: []
    };
    expect(validateCatalogue(invalid).some((issue) => issue.code === "duplicate-id")).toBe(true);
  });

  it("detects recipes referencing missing resources", () => {
    const invalid: Catalogue = {
      resources: catalogue.resources,
      machines: catalogue.machines,
      recipes: [{ ...catalogue.recipes[0], inputs: [{ resourceId: "missing_resource", amount: 1 }] }]
    };
    expect(validateCatalogue(invalid).some((issue) => issue.code === "unknown-resource")).toBe(true);
  });
});
