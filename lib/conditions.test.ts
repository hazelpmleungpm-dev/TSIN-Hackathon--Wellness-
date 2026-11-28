import { describe, expect, it } from "vitest";
import { CATEGORIES, CONDITIONS, toggleCondition } from "./conditions";

describe("condition chips", () => {
  it("has 12 conditions, each in a known category", () => {
    expect(CONDITIONS).toHaveLength(12);
    for (const c of CONDITIONS) expect(CATEGORIES.map((x) => x.id)).toContain(c.category);
  });
  it("adds and removes a chip", () => {
    expect(toggleCondition(["hypertension"], "diabetes")).toEqual(["hypertension", "diabetes"]);
    expect(toggleCondition(["hypertension", "diabetes"], "diabetes")).toEqual(["hypertension"]);
  });
  it("'None' clears everything else, and picking a condition clears 'None'", () => {
    expect(toggleCondition(["hypertension", "gout"], "none")).toEqual(["none"]);
    expect(toggleCondition(["none"], "gout")).toEqual(["gout"]);
  });
});
