// Deterministic Thai/English keyword matcher.
// Used two ways: (1) a safety net so red-flag words ALWAYS trigger the emergency rule,
// even if the AI misses them; (2) an offline fallback when there is no AI.
import type { Mood, SymptomCode } from "./types";

const KEYWORDS: Record<SymptomCode, string[]> = {
  chest_pain: ["เจ็บหน้าอก", "แน่นหน้าอก", "เจ็บอก", "แน่นอก", "chest pain", "chest tight"],
  slurred_speech: ["พูดไม่ชัด", "ลิ้นแข็ง", "ปากเบี้ยว", "พูดไม่ได้", "slurred", "can't speak", "cannot speak"],
  one_sided_weakness: ["แขนขาอ่อนแรง", "อ่อนแรงซีก", "ชาครึ่งซีก", "แขนอ่อนแรง", "ขาอ่อนแรง", "one-sided weakness", "one side weak"],
  fall: ["หกล้ม", "ล้มลง", "ลื่นล้ม", "ตกบันได", "fell", "fall"],
  fainting: ["เป็นลม", "หมดสติ", "วูบ", "faint", "passed out"],
  shortness_of_breath: ["หายใจไม่ออก", "หอบ", "เหนื่อยหอบ", "short of breath"],
  dizziness: ["เวียนหัว", "เวียนศีรษะ", "มึนหัว", "บ้านหมุน", "dizzy"],
  headache: ["ปวดหัว", "ปวดศีรษะ", "headache"],
  poor_sleep: ["นอนไม่หลับ", "นอนไม่ค่อยหลับ", "หลับไม่สนิท", "poor sleep", "couldn't sleep"],
  blurred_vision: ["ตาพร่า", "ตามัว", "มองไม่ชัด", "blurred"],
  help_button: [],
  pain: ["ปวดเข่า", "ปวดหลัง", "ปวดขา", "ปวดเมื่อย", "pain"],
};

export const RED_FLAGS: SymptomCode[] = [
  "chest_pain",
  "slurred_speech",
  "one_sided_weakness",
  "fall",
  "fainting",
  "help_button",
];

export const SYMPTOM_LABELS: Record<SymptomCode, { th: string; en: string }> = {
  dizziness: { th: "เวียนหัว", en: "dizziness" },
  headache: { th: "ปวดหัว", en: "headache" },
  poor_sleep: { th: "นอนไม่ค่อยหลับ", en: "poor sleep" },
  pain: { th: "ปวดเมื่อย", en: "aches" },
  blurred_vision: { th: "ตาพร่ามัว", en: "blurred vision" },
  shortness_of_breath: { th: "หายใจลำบาก", en: "short of breath" },
  chest_pain: { th: "เจ็บหน้าอก", en: "chest pain" },
  slurred_speech: { th: "พูดไม่ชัด", en: "slurred speech" },
  one_sided_weakness: { th: "แขนขาอ่อนแรงข้างเดียว", en: "one-sided weakness" },
  fall: { th: "หกล้ม", en: "fall" },
  fainting: { th: "เป็นลม", en: "fainting" },
  help_button: { th: "กดปุ่มขอความช่วยเหลือ", en: "pressed the help button" },
};

export function matchSymptoms(text: string): SymptomCode[] {
  const t = text.toLowerCase();
  const found = new Set<SymptomCode>();
  for (const [code, words] of Object.entries(KEYWORDS) as [SymptomCode, string[]][]) {
    // "pain" alone is too broad in English ("chest pain"), so skip it if chest pain matched.
    if (words.some((w) => t.includes(w.toLowerCase()))) found.add(code);
  }
  if (found.has("chest_pain")) found.delete("pain");
  if (found.has("fall") && /fallen asleep|fall asleep/.test(t)) found.delete("fall");
  return [...found];
}

export function hasRedFlag(symptoms: SymptomCode[]): boolean {
  return symptoms.some((s) => RED_FLAGS.includes(s));
}

const NOT_TAKEN = ["ยังไม่ได้กินยา", "ไม่ได้กินยา", "ลืมกินยา", "ยาหมด", "forgot", "didn't take", "haven't taken", "not taken"];
const TAKEN = ["กินยาแล้ว", "ทานยาแล้ว", "กินยาครบ", "took my pills", "taken my pills", "took my medicine"];

export function matchTookMeds(text: string): boolean | null {
  const t = text.toLowerCase();
  if (NOT_TAKEN.some((w) => t.includes(w))) return false;
  if (TAKEN.some((w) => t.includes(w))) return true;
  return null;
}

export function matchMood(text: string, symptoms: SymptomCode[]): Mood | null {
  const t = text.toLowerCase();
  if (hasRedFlag(symptoms) || /ไม่สบาย|ไม่ดี|แย่|bad|unwell/.test(t)) return "bad";
  if (symptoms.length > 0 || /พอใช้|เฉยๆ|okay|so-so/.test(t)) return "ok";
  if (/สบายดี|ดีจ้ะ|ดีค่ะ|ดีครับ|good|fine/.test(t)) return "good";
  return null;
}
