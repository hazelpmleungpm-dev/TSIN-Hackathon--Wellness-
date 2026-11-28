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
  values: { sys: 148, dia: 92, fastingGlucose: 112, hba1c: 6.1, ldl: 152, bmi: 26.5, weightKg: 62 },
  summaryTh:
    "คุณแม่มีความดันสูงกว่าเกณฑ์เล็กน้อย (148/92) น้ำตาลยังไม่ถึงเกณฑ์เบาหวานแต่ใกล้เคียง ไขมัน LDL สูง และน้ำหนักเกินเล็กน้อย ตอนนี้กินยาแอมโลดิพีนวันละ 1 เม็ดหลังอาหารเช้า ควรวัดความดันที่บ้านทุกเช้า ลดเค็ม และขยับร่างกายทุกวัน",
  summaryEn:
    "Mum's blood pressure is slightly above target (148/92). Blood sugar is close to, but below, the diabetes range. LDL cholesterol is high and she is a little overweight. She takes amlodipine once a day after breakfast. Check BP at home each morning, cut salt and stay active daily.",
};

export const DEMO_CHECKIN: Record<string, Omit<CheckinResult, "source">> = {
  "voice-dizzy": {
    transcript: "วันนี้เวียนหัวนิดหน่อยจ้ะ เมื่อคืนนอนไม่ค่อยหลับ ยังไม่ได้กินยาเช้าเลยจ้ะ",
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
