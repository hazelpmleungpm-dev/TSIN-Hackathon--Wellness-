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
