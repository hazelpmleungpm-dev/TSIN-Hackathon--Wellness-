// Condition chips for onboarding (rural Thailand, 50+), grouped by category.
// Each condition links to the care bundle the platform would suggest.
// Supplement suggestions need pharmacist review and no health claims (Thai FDA advertising rules).

export interface Condition {
  id: string;
  category: CategoryId;
  label: string;
  labelTh: string;
  context: string;
  contextTh: string;
  bundle: string;
  bundleTh: string;
}

export type CategoryId = "cardio" | "mobility" | "organ" | "wellness";

export const CATEGORIES: { id: CategoryId; label: string; labelTh: string }[] = [
  { id: "cardio", label: "Heart and metabolism", labelTh: "หัวใจและเมตาบอลิก" },
  { id: "mobility", label: "Mobility and bones", labelTh: "การเคลื่อนไหวและกระดูก" },
  { id: "organ", label: "Organs and senses", labelTh: "อวัยวะและประสาทสัมผัส" },
  { id: "wellness", label: "General wellness", labelTh: "สุขภาพทั่วไป" },
];

export const NONE_ID = "none";

export const CONDITIONS: Condition[] = [
  {
    id: "hypertension",
    category: "cardio",
    label: "High BP",
    labelTh: "ความดันสูง",
    context: "The #1 NCD risk in rural Thailand, linked to salty Isan and Thai food.",
    contextTh: "ความเสี่ยงโรคไม่ติดต่ออันดับ 1 ในชนบท เกี่ยวกับอาหารเค็ม",
    bundle: "Bluetooth BP cuff, low-salt meal boxes, CoQ10 / Omega-3",
    bundleTh: "เครื่องวัดความดันบลูทูธ ข้าวกล่องลดเค็ม CoQ10 / โอเมก้า 3",
  },
  {
    id: "diabetes",
    category: "cardio",
    label: "Diabetes",
    labelTh: "เบาหวาน",
    context: "Very common; needs routine sugar and foot checks.",
    contextTh: "พบบ่อยมาก ต้องตรวจน้ำตาลและเท้าสม่ำเสมอ",
    bundle: "Glucometer strips, diabetic nutrition shakes, foot-care checks",
    bundleTh: "แผ่นตรวจน้ำตาล นมสำหรับผู้ป่วยเบาหวาน ตรวจเท้า",
  },
  {
    id: "cholesterol",
    category: "cardio",
    label: "Cholesterol",
    labelTh: "ไขมันสูง",
    context: "Often comes with high BP and diabetes.",
    contextTh: "มักเกิดร่วมกับความดันและเบาหวาน",
    bundle: "Heart-healthy meal delivery, Omega-3 / plant sterols",
    bundleTh: "อาหารดีต่อหัวใจ โอเมก้า 3 / แพลนท์สเตอรอล",
  },
  {
    id: "arthritis",
    category: "mobility",
    label: "Arthritis / joint pain",
    labelTh: "ข้อเข่า / ปวดข้อ",
    context: "Common in former farmers (knee and back osteoarthritis).",
    contextTh: "พบบ่อยในอดีตเกษตรกร (ข้อเข่าและหลังเสื่อม)",
    bundle: "Home physio, collagen / calcium, walking stick",
    bundleTh: "กายภาพที่บ้าน คอลลาเจน / แคลเซียม ไม้เท้า",
  },
  {
    id: "osteoporosis",
    category: "mobility",
    label: "Osteoporosis / weak bones",
    labelTh: "กระดูกพรุน",
    context: "High fracture risk from minor slips.",
    contextTh: "ลื่นนิดเดียวก็เสี่ยงกระดูกหัก",
    bundle: "Calcium + D3 auto-refill, bathroom grab bars",
    bundleTh: "แคลเซียม + D3 เติมอัตโนมัติ ราวจับในห้องน้ำ",
  },
  {
    id: "fall-risk",
    category: "mobility",
    label: "Balance / fall risk",
    labelTh: "ทรงตัว / เสี่ยงหกล้ม",
    context: "Dizziness or unsteady walking; a major cause of sudden hospital stays.",
    contextTh: "เวียนหัวหรือเดินไม่มั่นคง สาเหตุหลักของการเข้าโรงพยาบาลกะทันหัน",
    bundle: "GPS SOS pendant, home safety check, quad cane",
    bundleTh: "จี้ SOS พร้อม GPS ตรวจความปลอดภัยในบ้าน ไม้เท้าสี่ขา",
  },
  {
    id: "ckd",
    category: "organ",
    label: "Kidney disease (CKD)",
    labelTh: "โรคไต",
    context: "Especially common in Isan; needs a strict diet.",
    contextTh: "พบมากในภาคอีสาน ต้องคุมอาหารเข้มงวด",
    bundle: "Kidney-friendly low-salt meals, lab check-up reminders",
    bundleTh: "อาหารสำหรับผู้ป่วยไต ลดเค็ม เตือนตรวจเลือด",
  },
  {
    id: "gout",
    category: "organ",
    label: "Gout",
    labelTh: "เกาต์",
    context: "Flare-ups can stop them walking for days.",
    contextTh: "กำเริบแล้วเดินไม่ได้หลายวัน",
    bundle: "Purine-control diet alerts, tele-pharmacy for flare-ups",
    bundleTh: "เตือนอาหารพิวรีนสูง ปรึกษาเภสัชออนไลน์ตอนกำเริบ",
  },
  {
    id: "vision",
    category: "organ",
    label: "Vision / cataracts",
    labelTh: "สายตา / ต้อกระจก",
    context: "Makes pill labels hard to read and raises fall risk.",
    contextTh: "อ่านฉลากยาลำบาก และเสี่ยงหกล้มมากขึ้น",
    bundle: "Voice and large-print pill reminders, cataract screening escort",
    bundleTh: "เตือนยาด้วยเสียงและตัวอักษรใหญ่ พาไปตรวจต้อกระจก",
  },
  {
    id: "sleep",
    category: "wellness",
    label: "Poor sleep / fatigue",
    labelTh: "นอนไม่หลับ / อ่อนเพลีย",
    context: "An early sign of stress, night-time urination or heart strain.",
    contextTh: "สัญญาณแรกของความเครียด ปัสสาวะกลางคืน หรือหัวใจทำงานหนัก",
    bundle: "Sleep support, nurse check-in calls",
    bundleTh: "ตัวช่วยการนอน พยาบาลโทรเช็กอิน",
  },
  {
    id: "memory",
    category: "wellness",
    label: "Memory / forgetfulness",
    labelTh: "ความจำ / ขี้ลืม",
    context: "Early memory decline; high risk of missed or double doses.",
    contextTh: "ความจำเริ่มถดถอย เสี่ยงลืมยาหรือกินยาซ้ำ",
    bundle: "Smart chime pillbox, daily family voice check-ins",
    bundleTh: "กล่องยาอัจฉริยะส่งเสียงเตือน ลูกหลานส่งเสียงเช็กอินทุกวัน",
  },
  {
    id: NONE_ID,
    category: "wellness",
    label: "None / prevention only",
    labelTh: "ไม่มี / ป้องกันไว้ก่อน",
    context: "Healthy parents whose children want baseline monitoring.",
    contextTh: "พ่อแม่สุขภาพดี ลูกต้องการติดตามไว้ก่อน",
    bundle: "Quarterly nurse vitals check, general multivitamin",
    bundleTh: "พยาบาลวัดสัญญาณชีพทุก 3 เดือน วิตามินรวม",
  },
];

export const conditionById = (id: string) => CONDITIONS.find((c) => c.id === id);

/** Toggle a chip. "None" can't be combined with anything else. */
export function toggleCondition(selected: string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  if (id === NONE_ID) return [NONE_ID];
  return [...selected.filter((x) => x !== NONE_ID), id];
}
