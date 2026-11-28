import { describe, expect, it } from "vitest";
import { evaluate, evaluateBaseline, pillHistory } from "./rules";
import { hasRedFlag, matchMood, matchSymptoms, matchTookMeds } from "./symptoms";
import type { CheckIn, Reading } from "./types";

const NOW = new Date("2026-11-28T09:00:00");
const daysAgo = (d: number, hour = 8) => {
  const t = new Date(NOW.getTime() - d * 86400000);
  t.setHours(hour, 0, 0, 0);
  return t.toISOString();
};
let n = 0;
const reading = (d: number, sys: number, dia: number, extra: Partial<Reading> = {}): Reading => ({
  id: `r${n++}`,
  timestamp: daysAgo(d),
  sys,
  dia,
  source: "photo",
  confirmed: true,
  ...extra,
});
const checkin = (d: number, extra: Partial<CheckIn> = {}): CheckIn => ({
  id: `c${n++}`,
  timestamp: daysAgo(d),
  transcript: "",
  symptoms: [],
  tookMeds: true,
  ...extra,
});

describe("evaluate: green", () => {
  it("is green with normal BP, pills taken, no symptoms", () => {
    const s = evaluate([reading(1, 128, 80), reading(0, 132, 84)], [checkin(1), checkin(0)], NOW);
    expect(s.level).toBe("green");
    expect(s.hits).toHaveLength(0);
  });
  it("is green with no data at all", () => {
    expect(evaluate([], [], NOW).level).toBe("green");
  });
  it("139/89 is still green (just under the line)", () => {
    expect(evaluate([reading(0, 139, 89)], [], NOW).level).toBe("green");
  });
});

describe("evaluate: yellow", () => {
  it("140/85 is yellow (systolic on the line)", () => {
    const s = evaluate([reading(0, 140, 85)], [], NOW);
    expect(s.level).toBe("yellow");
    expect(s.hits[0].ruleId).toBe("Y1_BP_RAISED");
  });
  it("130/90 is yellow (diastolic on the line)", () => {
    expect(evaluate([reading(0, 130, 90)], [], NOW).level).toBe("yellow");
  });
  it("a single 162/98 is yellow, not red (red needs two)", () => {
    const s = evaluate([reading(1, 150, 92), reading(0, 162, 98)], [], NOW);
    expect(s.level).toBe("yellow");
  });
  it("only the latest reading counts for yellow BP", () => {
    expect(evaluate([reading(2, 150, 95), reading(0, 125, 80)], [], NOW).level).toBe("green");
  });
  it("pills missed 2 days in a row is yellow", () => {
    const s = evaluate([], [checkin(1, { tookMeds: false }), checkin(0, { tookMeds: false })], NOW);
    expect(s.level).toBe("yellow");
    expect(s.hits[0].ruleId).toBe("Y2_PILLS_MISSED");
  });
  it("pills missed 1 day is still green", () => {
    expect(evaluate([], [checkin(1, { tookMeds: true }), checkin(0, { tookMeds: false })], NOW).level).toBe("green");
  });
  it("pills missed on 2 separate days (not in a row) is green", () => {
    const cs = [checkin(3, { tookMeds: false }), checkin(2, { tookMeds: true }), checkin(1, { tookMeds: false }), checkin(0, { tookMeds: true })];
    expect(evaluate([], cs, NOW).level).toBe("green");
  });
  it("fasting sugar 126 is yellow", () => {
    expect(evaluate([reading(0, 120, 80, { glucose: 126 })], [], NOW).level).toBe("yellow");
  });
});

describe("evaluate: red", () => {
  it("160/100 or higher twice in 7 days is red", () => {
    const s = evaluate([reading(3, 162, 98), reading(0, 165, 100)], [], NOW);
    expect(s.level).toBe("red");
    expect(s.hits[0].ruleId).toBe("R1_BP_HIGH_TWICE");
    expect(s.hits[0].en).toContain("2 times");
  });
  it("diastolic 100 alone counts towards the red rule", () => {
    expect(evaluate([reading(2, 150, 100), reading(0, 150, 101)], [], NOW).level).toBe("red");
  });
  it("two high readings 8+ days apart are not red", () => {
    expect(evaluate([reading(9, 165, 100), reading(0, 162, 98)], [], NOW).level).toBe("yellow");
  });
  it("a single 180/110 reading is red", () => {
    const s = evaluate([reading(0, 182, 100)], [], NOW);
    expect(s.level).toBe("red");
    expect(s.hits[0].ruleId).toBe("R2_BP_VERY_HIGH");
  });
  it("unconfirmed readings are ignored", () => {
    expect(evaluate([reading(1, 165, 100), reading(0, 170, 102, { confirmed: false })], [], NOW).level).toBe("yellow");
  });
  it("sugar under 70 is red", () => {
    expect(evaluate([reading(0, 120, 80, { glucose: 65 })], [], NOW).level).toBe("red");
  });
  it("sugar 250 is red", () => {
    expect(evaluate([reading(0, 120, 80, { glucose: 250 })], [], NOW).level).toBe("red");
  });
  it("lists every rule that fired, worst first", () => {
    const s = evaluate([reading(1, 165, 100), reading(0, 185, 112)], [checkin(1, { tookMeds: false }), checkin(0, { tookMeds: false })], NOW);
    expect(s.hits.map((h) => h.ruleId)).toEqual(["R2_BP_VERY_HIGH", "R1_BP_HIGH_TWICE", "Y2_PILLS_MISSED"]);
  });
});

describe("evaluate: emergency", () => {
  it("chest pain in today's check-in is an emergency", () => {
    const s = evaluate([reading(0, 125, 80)], [checkin(0, { symptoms: ["chest_pain"] })], NOW);
    expect(s.level).toBe("emergency");
    expect(s.hits[0].ruleId).toBe("E1_RED_FLAG_SYMPTOM");
  });
  it.each(["slurred_speech", "one_sided_weakness", "fall", "fainting", "help_button"] as const)("%s is an emergency", (sym) => {
    expect(evaluate([], [checkin(0, { symptoms: [sym] })], NOW).level).toBe("emergency");
  });
  it("dizziness alone is not an emergency", () => {
    expect(evaluate([], [checkin(0, { symptoms: ["dizziness"] })], NOW).level).toBe("green");
  });
  it("a red flag from 2 days ago no longer shows as an emergency", () => {
    expect(evaluate([], [checkin(2, { symptoms: ["fall"] })], NOW).level).toBe("green");
  });
  it("emergency beats red", () => {
    const s = evaluate([reading(1, 165, 100), reading(0, 170, 104)], [checkin(0, { symptoms: ["fainting"] })], NOW);
    expect(s.level).toBe("emergency");
  });
});

describe("pillHistory", () => {
  it("returns 7 days oldest first with null for no answer", () => {
    const h = pillHistory([checkin(6, { tookMeds: true }), checkin(0, { tookMeds: false })], NOW);
    expect(h).toEqual([true, null, null, null, null, null, false]);
  });
  it("a later 'took my pills' on the same day counts as taken", () => {
    const h = pillHistory([checkin(0, { tookMeds: false }), { ...checkin(0, { tookMeds: true }), timestamp: daysAgo(0, 9) }], NOW);
    expect(h.at(-1)).toBe(true);
  });
});

describe("evaluateBaseline", () => {
  it("demo report (148/92, FBS 112, HbA1c 6.1, BMI 26.5) is yellow", () => {
    const s = evaluateBaseline({ sys: 148, dia: 92, fastingGlucose: 112, hba1c: 6.1, bmi: 26.5 });
    expect(s.level).toBe("yellow");
    expect(s.hits.map((h) => h.ruleId).sort()).toEqual(["B1_BP_RAISED", "B4_BMI"]);
  });
  it("all normal is green", () => {
    expect(evaluateBaseline({ sys: 120, dia: 78, fastingGlucose: 90, hba1c: 5.4, bmi: 22 }).level).toBe("green");
  });
  it("BP 165/95 at baseline is red", () => {
    expect(evaluateBaseline({ sys: 165, dia: 95 }).level).toBe("red");
  });
  it("HbA1c 6.5 is yellow", () => {
    expect(evaluateBaseline({ hba1c: 6.5 }).level).toBe("yellow");
  });
});

describe("symptom keywords (safety net)", () => {
  it("finds chest pain in Thai", () => {
    expect(matchSymptoms("แม่เจ็บหน้าอกมากเลย")).toContain("chest_pain");
  });
  it("finds dizziness and poor sleep in the demo voice note", () => {
    const s = matchSymptoms("วันนี้เวียนหัวนิดหน่อยจ้ะ เมื่อคืนนอนไม่ค่อยหลับ ยังไม่ได้กินยาเช้าเลยจ้ะ");
    expect(s).toEqual(expect.arrayContaining(["dizziness", "poor_sleep"]));
    expect(hasRedFlag(s)).toBe(false);
  });
  it("finds a fall", () => {
    expect(hasRedFlag(matchSymptoms("เมื่อเช้าหกล้มในห้องน้ำ"))).toBe(true);
  });
  it("does not treat 'fall asleep' as a fall", () => {
    expect(matchSymptoms("I could not fall asleep")).not.toContain("fall");
  });
  it("reads pill answers", () => {
    expect(matchTookMeds("ยังไม่ได้กินยาเช้าเลย")).toBe(false);
    expect(matchTookMeds("กินยาแล้วจ้ะ")).toBe(true);
    expect(matchTookMeds("สบายดี")).toBeNull();
  });
  it("reads mood", () => {
    expect(matchMood("สบายดีจ้ะ", [])).toBe("good");
    expect(matchMood("เวียนหัว", ["dizziness"])).toBe("ok");
    expect(matchMood("เจ็บหน้าอก", ["chest_pain"])).toBe("bad");
  });
});

describe("drift, pain and fall-risk rules", () => {
  it("3 rising readings ending at 130+ is a yellow drift alert", () => {
    const s = evaluate([reading(2, 131, 82), reading(1, 134, 84), reading(0, 138, 86)], [], NOW);
    expect(s.level).toBe("yellow");
    expect(s.hits[0].ruleId).toBe("Y4_BP_DRIFT");
    expect(s.hits[0].en).toContain("131 → 134 → 138");
  });
  it("rising but still under 130 is not drift", () => {
    expect(evaluate([reading(2, 118, 76), reading(1, 122, 78), reading(0, 126, 80)], [], NOW).level).toBe("green");
  });
  it("a dip in the middle is not drift", () => {
    expect(evaluate([reading(2, 134, 82), reading(1, 131, 84), reading(0, 136, 86)], [], NOW).level).toBe("green");
  });
  it("drift is not added when a red rule already fired", () => {
    const s = evaluate([reading(2, 150, 90), reading(1, 165, 100), reading(0, 170, 104)], [], NOW);
    expect(s.hits.map((h) => h.ruleId)).not.toContain("Y4_BP_DRIFT");
  });
  it("knee pain 7/10 is yellow, 6/10 is not", () => {
    expect(evaluate([], [checkin(0, { pain: 7 })], NOW).hits[0].ruleId).toBe("Y5_PAIN_HIGH");
    expect(evaluate([], [checkin(0, { pain: 6 })], NOW).level).toBe("green");
  });
  it("only the latest pain answer counts", () => {
    expect(evaluate([], [checkin(1, { pain: 8 }), checkin(0, { pain: 3 })], NOW).level).toBe("green");
  });
  it("Timed Up and Go of 13.5 s or more is high fall risk", () => {
    const a = (tug: number) => [{ id: "a", timestamp: daysAgo(0), tugSeconds: tug, pain: 5, flexionDeg: 100 }];
    expect(evaluate([], [], NOW, a(19)).hits[0].ruleId).toBe("Y6_FALL_RISK");
    expect(evaluate([], [], NOW, a(12)).level).toBe("green");
  });
});
