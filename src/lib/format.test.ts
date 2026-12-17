import { describe, expect, it } from "vitest";
import { formatCredits, formatPower } from "./format";

describe("display formatters", () => {
  it("formats the credit balance with grouping", () => {
    expect(formatCredits(10000)).toBe("10,000");
  });

  it("formats power with units and bounded precision", () => {
    expect(formatPower(12.345)).toBe("12.35 MW");
  });
});
