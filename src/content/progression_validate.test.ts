import { describe, expect, it } from "vitest";
import { economy } from "./economy";
import { machines } from "./machines";
import { missions } from "./missions";
import { progression } from "./progression";
import { technologies } from "./technologies";
import { validateProgression } from "./progression_validate";

describe("progression and economy content", () => {
  it("validates the technology tree, missions, level curve and economy rules", () => {
    expect(validateProgression(technologies, missions, machines, progression, economy)).toEqual([]);
  });

  it("detects unknown technology prerequisites", () => {
    const invalid = [{ ...technologies[0], prerequisites: ["not_a_technology"] }];
    expect(validateProgression(invalid, [], machines, progression, economy).some((issue) => issue.code === "unknown-technology")).toBe(true);
  });

  it("rejects non-increasing level thresholds", () => {
    const invalid = { ...progression, levels: progression.levels.map((level, index) => index === 2 ? { ...level, experienceRequired: 1 } : level) };
    expect(validateProgression(technologies, missions, machines, invalid, economy).some((issue) => issue.code === "invalid-level-sequence")).toBe(true);
  });
});
