import { describe, expect, it } from "vitest";
import { economy } from "./economy";
import { machines, resources } from "./index";
import { missions } from "./missions";
import { progression } from "./progression";
import { technologies } from "./technologies";
import { validateProgression } from "./progression_validate";

describe("progression and economy content", () => {
  it("validates the technology tree, missions, level curve and economy rules", () => {
    expect(validateProgression(technologies, missions, machines, progression, economy, resources.map((resource) => resource.id))).toEqual([]);
  });

  it("detects unknown technology prerequisites", () => {
    const invalid = [{ ...technologies[0], prerequisites: ["not_a_technology"] }];
    expect(validateProgression(invalid, [], machines, progression, economy, resources.map((resource) => resource.id)).some((issue) => issue.code === "unknown-technology")).toBe(true);
  });

  it("detects dependency cycles", () => {
    const cyclic = technologies.slice(0, 2).map((technology) => ({ ...technology, prerequisites: technology.id === technologies[0].id ? [technologies[1].id] : [technologies[0].id] }));
    expect(validateProgression(cyclic, [], machines, progression, economy, resources.map((resource) => resource.id)).some((issue) => issue.code === "dependency-cycle")).toBe(true);
  });

  it("rejects non-increasing level thresholds", () => {
    const invalid = { ...progression, levels: progression.levels.map((level, index) => index === 2 ? { ...level, experienceRequired: 1 } : level) };
    expect(validateProgression(technologies, missions, machines, invalid, economy, resources.map((resource) => resource.id)).some((issue) => issue.code === "invalid-level-sequence")).toBe(true);
  });
});
