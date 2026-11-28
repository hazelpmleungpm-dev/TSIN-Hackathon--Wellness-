// Cached AI answers for the demo files in public/demo/.
// Used when there is no OPENAI_API_KEY, when "demo mode" is on, or when a live call fails,
// so the demo still works with no wifi.
import type { AdvicePlan, CheckinResult, Level, ReadBpResult, ReadReportResult } from "./types";

export const DEMO_BP: Record<string, Omit<ReadBpResult, "source">> = {
  "bp-high": { sys: 165, dia: 100, pulse: 88 },
  "bp-normal": { sys: 128, dia: 82, pulse: 76 },
  "bp-very-high": { sys: 182, dia: 112, pulse: 96 },
};

export const DEMO_REPORT: Omit<ReadReportResult, "source"> = {
  values: { sys: 145, dia: 92, fastingGlucose: 98, hba1c: 5.6, ldl: 138, bmi: 25.1, weightKg: 58 },
  summaryTh:
    "แม่เป็นความดันโลหิตสูงระยะที่ 1 (145/92) น้ำตาลปกติ ไขมัน LDL สูงเล็กน้อย น้ำหนักเกินนิดหน่อย กินยาวันละ 2 เวลา (เช้าและบ่ายสองโมง) ความเสี่ยงหลักคืออาหารเค็มและลืมยาบ่าย",
  summaryEn:
    "Mum has stage 1 high blood pressure (145/92). Blood sugar is normal; LDL cholesterol is a little high and she is slightly overweight. She takes pills twice a day (8 am and 2 pm). The main risks are salty food and missing the afternoon pill.",
  plan: [
    { th: "เป้าหมายความดันต่ำกว่า 130/80 ภายใน 90 วัน", en: "Target BP under 130/80 within 90 days" },
    { th: "กล่องยาอัจฉริยะเตือนยา 8:00 และ 14:00", en: "Smart pillbox chimes at 8:00 and 14:00" },
    { th: "ลดเค็ม: ส้มตำปลาร้า น้ำปลา ผงชูรส สัปดาห์ละไม่เกิน 2 ครั้ง", en: "Cut salt: som tam with pla ra, fish sauce, MSG at most twice a week" },
    { th: "วัดความดันด้วยเครื่องบลูทูธสัปดาห์ละ 3 ครั้ง", en: "Bluetooth cuff reading 3 times a week" },
    { th: "เดินเร็ววันละ 20 นาที", en: "Brisk walk 20 minutes a day" },
    { th: "พยาบาลโทรเช็กทุก 2 สัปดาห์", en: "Nurse check-in call every 2 weeks" },
  ],
};

// Dad's demo sheet (public/demo/discharge-sheet-dad.jpg): fictional, keep in sync with scripts/make-demo-assets.mjs
export const DEMO_REPORT_DAD: Omit<ReadReportResult, "source"> = {
  values: { sys: 136, dia: 84, fastingGlucose: 92, ldl: 118, bmi: 27.5, weightKg: 74 },
  summaryTh:
    "พ่อเป็นข้อเข่าเสื่อมทั้ง 2 ข้าง ข้างขวามากกว่า ปวดเวลาลุกนั่งและขึ้นบันได ความดัน น้ำตาล และไขมันอยู่ในเกณฑ์ปกติ ค่าการอักเสบไม่สูง น้ำหนักเกินเล็กน้อยซึ่งเพิ่มแรงกดที่เข่า ใช้ยาพาราเซตามอลเวลาปวด และเจลทาเข่าเช้า-เย็น",
  summaryEn:
    "Dad has osteoarthritis in both knees, worse on the right, with pain when standing up, sitting down and climbing stairs. His blood pressure, blood sugar and cholesterol are normal and inflammation markers are not raised. He is a little overweight, which adds load on his knees. He takes paracetamol when in pain and uses a knee gel morning and evening.",
  plan: [
    { th: "เป้าหมาย: ปวดเข่าลดลงครึ่งหนึ่ง และเดินได้วันละ 30 นาที ภายใน 90 วัน", en: "Target: halve knee pain and walk 30 minutes a day within 90 days" },
    { th: "บริหารต้นขา (เหยียดเข่าค้างไว้ 10 วินาที) วันละ 2 รอบ รอบละ 10 ครั้ง", en: "Thigh exercises (hold a straight-leg lift 10 seconds), 10 reps twice a day" },
    { th: "เลี่ยงนั่งยองๆ คุกเข่า และนั่งพับเพียบ ใช้เก้าอี้และส้วมชักโครกแทน", en: "Avoid squatting, kneeling and sitting on the floor; use a chair and a sit-down toilet" },
    { th: "ลดน้ำหนัก 3-4 กก. ใน 90 วัน เพื่อลดแรงกดที่เข่า", en: "Lose 3-4 kg over 90 days to take load off the knees" },
    { th: "ประคบอุ่นเข่า 15 นาทีก่อนเดิน และใช้ไม้เท้าข้างซ้ายเวลาปวดมาก", en: "Warm compress 15 minutes before walking; use a cane in the left hand on bad days" },
    { th: "นักกายภาพบำบัดโทรเช็กทุก 2 สัปดาห์ (ไม่ปรับยาเอง)", en: "Physiotherapist check-in call every 2 weeks (never change medicine yourself)" },
  ],
};

export const DEMO_CHECKIN: Record<string, Omit<CheckinResult, "source">> = {
  "voice-dizzy": {
    transcript: "วันนี้เวียนหัวนิดหน่อยจ้ะ เมื่อคืนนอนไม่ค่อยหลับ ยังไม่ได้กินยาเช้าเลยจ้ะ",
    transcriptEn: "A bit dizzy today. Didn't sleep well last night. Haven't taken my morning pill yet.",
    mood: "ok",
    symptoms: ["dizziness", "poor_sleep"],
    tookMeds: false,
  },
};

export function demoAdvice(level: Level): Omit<AdvicePlan, "source"> {
  if (level === "emergency") {
    return {
      headlineTh: "โทร 1669 ก่อน แล้วค่อยทำอย่างอื่น",
      headlineEn: "Call 1669 first, before anything else",
      steps: [
        { th: "โทร 1669 ทันที แจ้งอาการและที่อยู่ของแม่", en: "Call 1669 now with mum's symptoms and address" },
        { th: "ให้ผู้ดูแลในพื้นที่ไปอยู่กับแม่ระหว่างรอรถพยาบาล", en: "Ask the local carer to stay with mum until the ambulance arrives" },
        { th: "ส่งสรุปข้อมูลสุขภาพให้โรงพยาบาล", en: "Share the medical summary with the hospital" },
      ],
    };
  }
  if (level === "red") {
    return {
      headlineTh: "ความดันแม่สูงต่อเนื่อง ควรให้คนไปดูวันนี้ และนัดคุยกับแพทย์ภายใน 1-2 วัน",
      headlineEn: "Mum's BP keeps rising: get someone to see her today and a doctor within 1-2 days",
      steps: [
        { th: "โทรหาแม่ ถามว่ายังเวียนหัวไหม และกินยาเช้าหรือยัง", en: "Call mum: is she still dizzy, and has she taken this morning's pill?" },
        { th: "ส่งผู้ดูแลในพื้นที่ไปวัดความดันซ้ำที่บ้านภายในวันนี้", en: "Send the local carer to re-check her BP at home today" },
        { th: "นัดปรึกษาแพทย์ออนไลน์ เพื่อทบทวนยาความดัน (อย่าปรับยาเอง)", en: "Book a teleconsult to review her BP medicine (don't change doses yourself)" },
        { th: "ช่วยแม่ลดเค็ม: ลดน้ำปลา ปลาร้า และผงชูรส ใช้มะนาว สมุนไพรแทน", en: "Help her cut salt: less fish sauce, pla ra and MSG; use lime and herbs instead" },
        { th: "ถ้ามีเจ็บหน้าอก พูดไม่ชัด แขนขาอ่อนแรง ให้โทร 1669 ทันที", en: "If chest pain, slurred speech or weakness appear, call 1669 at once" },
      ],
    };
  }
  if (level === "yellow") {
    return {
      headlineTh: "ความดันเริ่มสูง ติดตามใกล้ชิดขึ้นในสัปดาห์นี้",
      headlineEn: "BP is creeping up: watch more closely this week",
      steps: [
        { th: "ชวนแม่วัดความดันทุกเช้าก่อนกินยา", en: "Ask mum to check BP every morning before her pill" },
        { th: "เตือนกินยาให้ตรงเวลา", en: "Remind her to take her pill on time" },
        { th: "ลดอาหารเค็ม เดินวันละ 20-30 นาที", en: "Less salty food; walk 20-30 minutes a day" },
      ],
    };
  }
  return {
    headlineTh: "ทุกอย่างดูดี ชมแม่สักหน่อย",
    headlineEn: "All looks good: give mum some praise",
    steps: [{ th: "โทรคุยกับแม่ และชมที่กินยาครบ", en: "Call mum and praise her for taking her pills" }],
  };
}
