// Alert rules. FIXED CODE, NEVER THE LLM.
// Demo thresholds, to be set by a clinician before any pilot.
import type { CheckIn, LabValues, Level, MobilityAssessment, Reading, RuleHit, Status } from "./types";
import { RED_FLAGS, SYMPTOM_LABELS } from "./symptoms";

export const THRESHOLDS = {
  bpYellow: { sys: 140, dia: 90 },
  bpRed: { sys: 160, dia: 100 },
  bpRedSingle: { sys: 180, dia: 110 },
  redRepeatCount: 2,
  windowDays: 7,
  fastingSugarYellow: 126,
  sugarLow: 70,
  sugarHigh: 250,
  missedDaysYellow: 2,
  hba1cYellow: 6.5,
  bmiYellow: 25, // Asian BMI cut-off for obesity
  emergencyWindowHours: 24,
  driftCount: 3, // rising readings in a row
  driftMinSys: 130, // only flag drift at or above the care-plan target
  painYellow: 7, // 0-10
  tugHighRisk: 13.5, // Timed Up and Go seconds, common fall-risk cut-off
} as const;

const RANK: Record<Level, number> = { green: 0, yellow: 1, red: 2, emergency: 3 };

export function worst(levels: Level[]): Level {
  return levels.reduce<Level>((a, b) => (RANK[b] > RANK[a] ? b : a), "green");
}

const DAY = 24 * 60 * 60 * 1000;

function within(ts: string, now: Date, ms: number) {
  const t = new Date(ts).getTime();
  return t <= now.getTime() && now.getTime() - t <= ms;
}

export function isRedBp(r: { sys: number; dia: number }) {
  return r.sys >= THRESHOLDS.bpRed.sys || r.dia >= THRESHOLDS.bpRed.dia;
}
export function isVeryHighBp(r: { sys: number; dia: number }) {
  return r.sys >= THRESHOLDS.bpRedSingle.sys || r.dia >= THRESHOLDS.bpRedSingle.dia;
}
export function isRaisedBp(r: { sys: number; dia: number }) {
  return r.sys >= THRESHOLDS.bpYellow.sys || r.dia >= THRESHOLDS.bpYellow.dia;
}

/** Local calendar date key, e.g. "2026-11-28". */
export function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Pills taken per day for the last `days` days (oldest first). null = no answer that day. */
export function pillHistory(checkins: CheckIn[], now: Date, days = 7): (boolean | null)[] {
  const out: (boolean | null)[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(new Date(now.getTime() - i * DAY));
    const that = checkins.filter((c) => dayKey(new Date(c.timestamp)) === key && c.tookMeds != null);
    if (that.length === 0) out.push(null);
    else out.push(that.some((c) => c.tookMeds === true));
  }
  return out;
}

export function evaluate(readings: Reading[], checkins: CheckIn[], now: Date, assessments: MobilityAssessment[] = []): Status {
  const hits: RuleHit[] = [];
  const confirmed = readings
    .filter((r) => r.confirmed && new Date(r.timestamp).getTime() <= now.getTime())
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const week = confirmed.filter((r) => within(r.timestamp, now, THRESHOLDS.windowDays * DAY));
  const latest = confirmed.at(-1);

  // EMERGENCY: red-flag symptom in a check-in in the last 24 h
  const recent = checkins.filter((c) => within(c.timestamp, now, THRESHOLDS.emergencyWindowHours * 60 * 60 * 1000));
  const flags = [...new Set(recent.flatMap((c) => c.symptoms.filter((s) => RED_FLAGS.includes(s))))];
  if (flags.length > 0) {
    hits.push({
      ruleId: "E1_RED_FLAG_SYMPTOM",
      level: "emergency",
      th: `แจ้งอาการอันตราย: ${flags.map((f) => SYMPTOM_LABELS[f].th).join(", ")}`,
      en: `Red-flag symptom reported: ${flags.map((f) => SYMPTOM_LABELS[f].en).join(", ")}`,
    });
  }

  // RED: one reading >= 180/110 in the last 7 days
  const veryHigh = week.filter(isVeryHighBp);
  if (veryHigh.length > 0) {
    const r = veryHigh.at(-1)!;
    hits.push({
      ruleId: "R2_BP_VERY_HIGH",
      level: "red",
      th: `ความดัน ${r.sys}/${r.dia} สูงถึงเกณฑ์ 180/110`,
      en: `One reading of ${r.sys}/${r.dia}, at or over 180/110`,
    });
  }

  // RED: >= 160/100 twice in 7 days
  const high = week.filter(isRedBp);
  if (high.length >= THRESHOLDS.redRepeatCount) {
    hits.push({
      ruleId: "R1_BP_HIGH_TWICE",
      level: "red",
      th: `ความดันสูงเกิน 160/100 ถึง ${high.length} ครั้งใน 7 วัน`,
      en: `Over 160/100 ${high.length} times in 7 days`,
    });
  }

  // RED / YELLOW: blood sugar
  const sugar = week.filter((r) => r.glucose != null).at(-1);
  if (sugar?.glucose != null) {
    if (sugar.glucose < THRESHOLDS.sugarLow || sugar.glucose >= THRESHOLDS.sugarHigh) {
      hits.push({
        ruleId: "R3_SUGAR_EXTREME",
        level: "red",
        th: `น้ำตาล ${sugar.glucose} mg/dL ต่ำกว่า 70 หรือสูงเกิน 250`,
        en: `Blood sugar ${sugar.glucose} mg/dL, under 70 or 250+`,
      });
    } else if (sugar.glucose >= THRESHOLDS.fastingSugarYellow) {
      hits.push({
        ruleId: "Y3_SUGAR_HIGH",
        level: "yellow",
        th: `น้ำตาลขณะอดอาหาร ${sugar.glucose} mg/dL (เกณฑ์ 126)`,
        en: `Fasting sugar ${sugar.glucose} mg/dL (limit 126)`,
      });
    }
  }

  // YELLOW: latest reading raised (140/90 or higher) but no red rule about it
  if (latest && isRaisedBp(latest) && !hits.some((h) => h.ruleId.startsWith("R1") || h.ruleId.startsWith("R2"))) {
    hits.push({
      ruleId: "Y1_BP_RAISED",
      level: "yellow",
      th: `ความดันล่าสุด ${latest.sys}/${latest.dia} สูงกว่า 140/90`,
      en: `Latest BP ${latest.sys}/${latest.dia}, above 140/90`,
    });
  }

  // YELLOW: pills missed 2 days in a row (most recent answered days)
  const pills = pillHistory(checkins, now, 7).filter((p): p is boolean => p !== null);
  const lastTwo = pills.slice(-THRESHOLDS.missedDaysYellow);
  if (lastTwo.length === THRESHOLDS.missedDaysYellow && lastTwo.every((p) => p === false)) {
    hits.push({
      ruleId: "Y2_PILLS_MISSED",
      level: "yellow",
      th: "ลืมกินยา 2 วันติดกัน",
      en: "Pills missed 2 days in a row",
    });
  }

  // YELLOW: drift, BP rose ${driftCount} readings in a row (catches it before it becomes a crisis)
  const lastN = confirmed.slice(-THRESHOLDS.driftCount);
  if (
    lastN.length === THRESHOLDS.driftCount &&
    lastN.every((r, i) => i === 0 || r.sys > lastN[i - 1].sys) &&
    lastN.at(-1)!.sys >= THRESHOLDS.driftMinSys &&
    !hits.some((h) => h.level === "red")
  ) {
    const path = lastN.map((r) => r.sys).join(" → ");
    hits.push({ ruleId: "Y4_BP_DRIFT", level: "yellow", th: `ความดันขึ้นต่อเนื่อง 3 ครั้ง (${path})`, en: `BP drifting up 3 readings in a row (${path})` });
  }

  // YELLOW: high knee pain in the latest pain answer
  const painAnswers = checkins.filter((c) => c.pain != null && new Date(c.timestamp).getTime() <= now.getTime());
  const lastPain = painAnswers.at(-1);
  if (lastPain?.pain != null && lastPain.pain >= THRESHOLDS.painYellow) {
    hits.push({ ruleId: "Y5_PAIN_HIGH", level: "yellow", th: `ปวดเข่ามาก ${lastPain.pain}/10`, en: `High knee pain, ${lastPain.pain}/10` });
  }

  // YELLOW: high fall risk from the latest Timed Up and Go
  const lastTug = [...assessments].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).at(-1);
  if (lastTug && lastTug.tugSeconds >= THRESHOLDS.tugHighRisk) {
    hits.push({ ruleId: "Y6_FALL_RISK", level: "yellow", th: `เสี่ยงหกล้มสูง (ลุกเดิน ${lastTug.tugSeconds} วินาที)`, en: `High fall risk (Timed Up and Go ${lastTug.tugSeconds} s)` });
  }

  hits.sort((a, b) => RANK[b.level] - RANK[a.level]);
  return { level: worst(hits.map((h) => h.level)), hits };
}

/** Baseline from a check-up report (single snapshot, not a trend). */
export function evaluateBaseline(v: LabValues): Status {
  const hits: RuleHit[] = [];
  if (v.sys != null && v.dia != null) {
    if (isRedBp({ sys: v.sys, dia: v.dia })) {
      hits.push({ ruleId: "B1_BP_HIGH", level: "red", th: `ความดัน ${v.sys}/${v.dia} สูงมาก`, en: `BP ${v.sys}/${v.dia} is high` });
    } else if (isRaisedBp({ sys: v.sys, dia: v.dia })) {
      hits.push({ ruleId: "B1_BP_RAISED", level: "yellow", th: `ความดัน ${v.sys}/${v.dia} สูงกว่า 140/90`, en: `BP ${v.sys}/${v.dia}, above 140/90` });
    }
  }
  if (v.fastingGlucose != null) {
    if (v.fastingGlucose < THRESHOLDS.sugarLow || v.fastingGlucose >= THRESHOLDS.sugarHigh) {
      hits.push({ ruleId: "B2_SUGAR_EXTREME", level: "red", th: `น้ำตาล ${v.fastingGlucose} mg/dL ผิดปกติมาก`, en: `Sugar ${v.fastingGlucose} mg/dL is out of range` });
    } else if (v.fastingGlucose >= THRESHOLDS.fastingSugarYellow) {
      hits.push({ ruleId: "B2_SUGAR_HIGH", level: "yellow", th: `น้ำตาล ${v.fastingGlucose} mg/dL (เกณฑ์ 126)`, en: `Fasting sugar ${v.fastingGlucose} mg/dL (limit 126)` });
    }
  }
  if (v.hba1c != null && v.hba1c >= THRESHOLDS.hba1cYellow) {
    hits.push({ ruleId: "B3_HBA1C", level: "yellow", th: `น้ำตาลสะสม ${v.hba1c}% (เกณฑ์ 6.5)`, en: `HbA1c ${v.hba1c}% (limit 6.5)` });
  }
  if (v.bmi != null && v.bmi >= THRESHOLDS.bmiYellow) {
    hits.push({ ruleId: "B4_BMI", level: "yellow", th: `ดัชนีมวลกาย ${v.bmi} (เกณฑ์ 25)`, en: `BMI ${v.bmi} (limit 25)` });
  }
  hits.sort((a, b) => RANK[b.level] - RANK[a.level]);
  return { level: worst(hits.map((h) => h.level)), hits };
}
