// The two demo stories. All people, places and numbers are fictional.
// Prices are examples to validate, in Thai baht.
import type { AppState, CheckIn, Order, Parent, Payer, Reading, ScenarioId } from "./types";

export interface ShopItem {
  sku: string;
  icon: string;
  title: string;
  titleTh: string;
  blurb: string;
  blurbTh: string;
  price: number;
  priceNote: string;
  priceNoteTh: string;
  takeRate: number;
  kind: Order["kind"];
}

export interface Step {
  title: string;
  titleTh: string;
  hint: string; // what to click next
  hintTh: string;
  done: (s: AppState) => boolean;
}

export interface Tile {
  icon: string;
  label: string;
  labelTh: string;
  action: string; // handled in components/ParentChat.tsx
  danger?: boolean;
}

export interface Device {
  icon: string;
  label: string;
  action: string; // handled in lib/flows.ts
  danger?: boolean;
}

export interface TeamAction {
  id: string; // handled in lib/flows.ts
  who: string;
  icon: string;
  label: string;
  available: (s: AppState) => boolean;
  done: (s: AppState) => boolean;
}

export interface Scenario {
  id: ScenarioId;
  tab: string;
  tagline: string;
  parent: Omit<Parent, "baseline" | "carePlan">;
  payer: Payer;
  nurse: string;
  nurseTh: string;
  readings: { dayOffset: number; time: string; sys: number; dia: number; pulse: number }[];
  checkins: (Omit<CheckIn, "id" | "timestamp"> & { dayOffset: number; time: string })[];
  greeting: { th: string; en: string };
  initialOrders: string[]; // skus already active
  shop: ShopItem[];
  steps: Step[];
  tiles: Tile[];
  devices: Device[];
  team: TeamAction[];
}

const has = (s: AppState, flag: string) => Boolean(s.flags[flag]);
const bought = (s: AppState, sku: string) => s.orders.some((o) => o.sku === sku);

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  bp: {
    id: "bp",
    tab: "1 · Hypertension",
    tagline: "The silent killer: daily adherence, salt and an SOS pendant",
    parent: {
      id: "mae-somsri",
      title: "Mum",
      titleTh: "แม่",
      name: "Somsri",
      nameTh: "สมศรี",
      age: 62,
      province: "Khon Kaen",
      provinceTh: "ขอนแก่น",
      conditions: ["hypertension"],
      meds: [
        { name: "Amlodipine 5 mg", times: ["08:00"] },
        { name: "Hydrochlorothiazide 25 mg", times: ["14:00"] },
      ],
    },
    payer: { name: "Ploy", nameTh: "พลอย", age: 34, relation: "daughter", city: "Bangkok", cityTh: "กรุงเทพฯ", job: "office worker, 9 am to 7 pm" },
    nurse: "Nurse Prapai",
    nurseTh: "พยาบาลประไพ",
    // After her check-up (145/92) BP has come down a little. A cuff reading of 151 later makes a 3-reading drift.
    readings: [
      { dayOffset: 7, time: "07:40", sys: 138, dia: 88, pulse: 74 },
      { dayOffset: 6, time: "07:35", sys: 135, dia: 86, pulse: 76 },
      { dayOffset: 5, time: "07:50", sys: 133, dia: 85, pulse: 75 },
      { dayOffset: 4, time: "07:45", sys: 136, dia: 86, pulse: 77 },
      { dayOffset: 3, time: "08:05", sys: 132, dia: 84, pulse: 74 },
      { dayOffset: 2, time: "07:55", sys: 129, dia: 82, pulse: 72 },
      { dayOffset: 1, time: "07:40", sys: 133, dia: 84, pulse: 73 },
    ],
    checkins: [
      { dayOffset: 6, time: "08:05", transcript: "เปิดกล่องยาเช้า", transcriptEn: "Opened morning pillbox", symptoms: [], tookMeds: true },
      { dayOffset: 5, time: "08:10", transcript: "เปิดกล่องยาเช้า", transcriptEn: "Opened morning pillbox", symptoms: [], tookMeds: true },
      { dayOffset: 4, time: "08:02", transcript: "สบายดีจ้ะ กินส้มตำปลาร้าเมื่อวาน", transcriptEn: "I'm fine. Had som tam with fermented fish yesterday", mood: "good", symptoms: [], tookMeds: true },
      { dayOffset: 3, time: "15:30", transcript: "ลืมยาบ่าย", transcriptEn: "Missed the afternoon pill", symptoms: [], tookMeds: false },
      { dayOffset: 2, time: "08:04", transcript: "เปิดกล่องยาเช้า", transcriptEn: "Opened morning pillbox", symptoms: [], tookMeds: true },
      { dayOffset: 1, time: "08:06", transcript: "ปวดหัวนิดหน่อยจ้ะ", transcriptEn: "A bit of a headache", mood: "ok", symptoms: ["headache"], tookMeds: true },
    ],
    greeting: {
      th: "สวัสดีค่ะคุณแม่สมศรี 🌼 เช้านี้รู้สึกอย่างไรบ้างคะ?",
      en: "Good morning Mae Somsri 🌼 How are you feeling today?",
    },
    initialOrders: [],
    shop: [
      { sku: "care-cycle", icon: "🗓️", title: "90-day care cycle", titleTh: "แผนดูแล 90 วัน", blurb: "Daily check-ins, alerts, weekly digest, nurse on call", blurbTh: "เช็กอินทุกวัน แจ้งเตือน สรุปรายสัปดาห์ พยาบาลพร้อมช่วย", price: 897, priceNote: "฿299 × 3 months", priceNoteTh: "฿299 × 3 เดือน", takeRate: 1, kind: "subscription" },
      { sku: "meals-lowsalt", icon: "🍱", title: "Low-salt Thai lunch boxes", titleTh: "ข้าวกล่องลดเค็ม", blurb: "2 weeks, 3 warm lunches a week from a Khon Kaen partner kitchen", blurbTh: "2 สัปดาห์ สัปดาห์ละ 3 มื้อ จากครัวพาร์ทเนอร์ในขอนแก่น", price: 1290, priceNote: "6 meals", priceNoteTh: "6 มื้อ", takeRate: 0.3, kind: "consumable" },
      { sku: "heart-pack", icon: "💊", title: "Heart vitamin pack", titleTh: "ชุดวิตามินหัวใจ", blurb: "CoQ10 + Omega-3, pharmacist-checked against Mum's medicines", blurbTh: "CoQ10 + โอเมก้า 3 เภสัชกรตรวจกับยาของแม่แล้ว", price: 690, priceNote: "per month", priceNoteTh: "ต่อเดือน", takeRate: 0.35, kind: "consumable" },
      { sku: "nurse-visit", icon: "🏡", title: "Nurse home visit", titleTh: "พยาบาลเยี่ยมบ้าน", blurb: "Re-check BP and medicines at home today", blurbTh: "วัดความดันและดูยาที่บ้านวันนี้", price: 400, priceNote: "per visit", priceNoteTh: "ต่อครั้ง", takeRate: 0.2, kind: "service" },
      { sku: "teleconsult", icon: "🩺", title: "Online doctor", titleTh: "ปรึกษาแพทย์ออนไลน์", blurb: "15-minute video call with a partner hospital doctor", blurbTh: "วิดีโอคอล 15 นาทีกับแพทย์โรงพยาบาลพาร์ทเนอร์", price: 350, priceNote: "per call", priceNoteTh: "ต่อครั้ง", takeRate: 0.15, kind: "service" },
      { sku: "escort", icon: "🚑", title: "Ambulance + hospital escort", titleTh: "รถพยาบาลและผู้ช่วยพาไปโรงพยาบาล", blurb: "Escort stays with Mum until a doctor sees her", blurbTh: "ผู้ช่วยอยู่กับแม่จนพบแพทย์", price: 1500, priceNote: "on demand", priceNoteTh: "ตามครั้ง", takeRate: 0.4, kind: "emergency" },
    ],
    steps: [
      { title: "Check-up scan + care plan", titleTh: "สแกนผลตรวจ + แผนดูแล", hint: "Ploy scans Mum's discharge sheet and approves the 90-day plan (right phone)", hintTh: "พลอยสแกนใบผลตรวจของแม่และอนุมัติแผน 90 วัน (โทรศัพท์ขวา)", done: (s) => Boolean(s.parent.carePlan?.approvedAt) },
      { title: "Adherence + nutrition", titleTh: "กินยา + อาหาร", hint: "Ploy buys the low-salt lunches; Mum opens her smart pillbox (under the left phone)", hintTh: "พลอยซื้อข้าวกล่องลดเค็ม แม่เปิดกล่องยาอัจฉริยะ (ใต้โทรศัพท์ซ้าย)", done: (s) => bought(s, "meals-lowsalt") && has(s, "pillboxOpened") },
      { title: "Trend monitoring", titleTh: "ติดตามแนวโน้ม", hint: "Mum uses the BP cuff (151/95): Ploy gets a yellow drift alert and sends a nurse", hintTh: "แม่ใช้เครื่องวัด (151/95) พลอยได้แจ้งเตือนสีเหลืองและส่งพยาบาล", done: (s) => has(s, "driftSeen") && bought(s, "nurse-visit") },
      { title: "SOS pendant", titleTh: "ปุ่ม SOS", hint: "Mum presses her SOS pendant; Ploy authorises the ambulance escort", hintTh: "แม่กดจี้ SOS พลอยอนุมัติรถพยาบาลและผู้ช่วย", done: (s) => bought(s, "escort") },
    ],
    tiles: [
      { icon: "🙂", label: "How I feel", labelTh: "สบายดี / ไม่สบาย", action: "feel" },
      { icon: "📷", label: "Send BP photo", labelTh: "ส่งรูปความดัน", action: "photo" },
      { icon: "💊", label: "Took my pills", labelTh: "กินยาแล้ว", action: "pills" },
      { icon: "🆘", label: "Help", labelTh: "ขอความช่วยเหลือ", action: "help", danger: true },
    ],
    devices: [
      { icon: "💊", label: "Open smart pillbox", action: "pillbox" },
      { icon: "🩺", label: "BP cuff: 128/82", action: "cuff:128/82" },
      { icon: "🩺", label: "BP cuff: 151/95", action: "cuff:151/95" },
      { icon: "🩺", label: "BP cuff: 182/112", action: "cuff:182/112" },
      { icon: "🆘", label: "Press SOS pendant", action: "pendant", danger: true },
    ],
    team: [
      { id: "nurse-arrives", who: "Nurse Prapai", icon: "🏡", label: "Arrive at Mum's house, re-check BP (138/86)", available: (s) => bought(s, "nurse-visit"), done: (s) => has(s, "nurseVisited") },
      { id: "volunteer-arrives", who: "Volunteer Somchai (อสม.)", icon: "🛵", label: "Arrive within 15 min, stay with Mum", available: (s) => has(s, "sos"), done: (s) => has(s, "volunteerArrived") },
    ],
  },

  knee: {
    id: "knee",
    tab: "2 · Knee arthritis",
    tagline: "Mobility and independence: physio, joint care and fall prevention",
    parent: {
      id: "por-chai",
      title: "Dad",
      titleTh: "พ่อ",
      name: "Chai",
      nameTh: "ชาย",
      age: 68,
      province: "Mae Rim, Chiang Mai",
      provinceTh: "แม่ริม เชียงใหม่",
      conditions: ["arthritis", "fall-risk"],
      meds: [{ name: "Paracetamol 500 mg (as needed)", times: ["08:00", "18:00"] }],
    },
    payer: { name: "Krit", nameTh: "กฤษ", age: 41, relation: "son", city: "Rayong", cityTh: "ระยอง", job: "factory supervisor" },
    nurse: "Nurse Jan",
    nurseTh: "พยาบาลจันทร์",
    readings: [],
    checkins: [
      { dayOffset: 6, time: "08:20", transcript: "ปวดเข่าจ้ะ", transcriptEn: "Knee hurts", symptoms: ["pain"], pain: 7 },
      { dayOffset: 5, time: "08:15", transcript: "ปวดเข่ามาก ลุกจากพื้นลำบาก", transcriptEn: "Knee hurts a lot, hard to stand up from the floor", symptoms: ["pain"], pain: 8 },
      { dayOffset: 4, time: "08:30", transcript: "ปวดเหมือนเดิม", transcriptEn: "Same pain", symptoms: ["pain"], pain: 7 },
      { dayOffset: 3, time: "08:10", transcript: "ไม่ได้ออกไปเดินเลย", transcriptEn: "Didn't go out walking", symptoms: ["pain"], pain: 7 },
      { dayOffset: 2, time: "08:25", transcript: "ปวดเข่า", transcriptEn: "Knee pain", symptoms: ["pain"], pain: 8 },
      { dayOffset: 1, time: "08:40", transcript: "ปวดเข่า นั่งทั้งวัน", transcriptEn: "Knee pain, sat all day", symptoms: ["pain"], pain: 7 },
    ],
    greeting: { th: "สวัสดีครับพ่อชาย ☀️ วันนี้เข่าเป็นอย่างไรบ้างครับ?", en: "Good morning Por Chai ☀️ How is your knee today?" },
    initialOrders: ["base-sub"],
    shop: [
      { sku: "base-sub", icon: "🗓️", title: "Huang Yai Care", titleTh: "ห่วงใยแคร์", blurb: "Daily check-ins, alerts, weekly digest", blurbTh: "เช็กอินทุกวัน แจ้งเตือน สรุปรายสัปดาห์", price: 299, priceNote: "per month", priceNoteTh: "ต่อเดือน", takeRate: 1, kind: "subscription" },
      { sku: "physio-plan", icon: "🧑‍⚕️", title: "Home physio, 4 weeks", titleTh: "กายภาพที่บ้าน 4 สัปดาห์", blurb: "8 home visits by a certified physio + daily 5-minute voice-guided stretches", blurbTh: "นักกายภาพมาบ้าน 8 ครั้ง + ยืดเหยียดตามเสียง 5 นาทีทุกวัน", price: 4800, priceNote: "8 visits", priceNoteTh: "8 ครั้ง", takeRate: 0.22, kind: "service" },
      { sku: "joint-pack", icon: "📦", title: "Joint care pack, auto-refill", titleTh: "ชุดดูแลข้อ เติมอัตโนมัติ", blurb: "Type II collagen, calcium + D3, turmeric. Pharmacist-checked against Dad's medicines", blurbTh: "คอลลาเจนไทป์ทู แคลเซียม + D3 ขมิ้นชัน เภสัชกรตรวจกับยาของพ่อแล้ว", price: 790, priceNote: "per month", priceNoteTh: "ต่อเดือน", takeRate: 0.4, kind: "consumable" },
      { sku: "quad-cane", icon: "🦯", title: "Quad cane, fitted to Dad's height", titleTh: "ไม้เท้าสี่ขา ปรับตามส่วนสูงพ่อ", blurb: "Lightweight; the physio fits it at the next visit", blurbTh: "น้ำหนักเบา นักกายภาพปรับให้ครั้งหน้า", price: 890, priceNote: "one-off", priceNoteTh: "ครั้งเดียว", takeRate: 0.35, kind: "hardware" },
      { sku: "bath-safety", icon: "🛁", title: "Grab bars + non-slip mats, installed", titleTh: "ราวจับ + แผ่นกันลื่น พร้อมติดตั้ง", blurb: "For the slippery bathroom tiles in the nurse's photo", blurbTh: "สำหรับพื้นห้องน้ำลื่นตามรูปที่พยาบาลถ่าย", price: 1650, priceNote: "incl. ฿300 install", priceNoteTh: "รวมค่าติดตั้ง ฿300", takeRate: 0.3, kind: "hardware" },
    ],
    steps: [
      { title: "Functional assessment", titleTh: "ประเมินการเคลื่อนไหว", hint: "Nurse Jan records Dad's Timed Up and Go and pain score (middle panel)", hintTh: "พยาบาลจันทร์บันทึกการลุกเดินและคะแนนปวด (แผงกลาง)", done: (s) => s.assessments.length > 0 },
      { title: "Home physio", titleTh: "กายภาพที่บ้าน", hint: "Krit books physio; Dad does today's stretches; the physio uploads a clip", hintTh: "กฤษจองกายภาพ พ่อยืดเหยียด นักกายภาพส่งคลิป", done: (s) => bought(s, "physio-plan") && has(s, "stretchesDone") && has(s, "clipUploaded") },
      { title: "Joint nutrition", titleTh: "อาหารเสริมข้อ", hint: "Krit turns on the joint pack auto-refill; Dad confirms the delivery", hintTh: "กฤษเปิดเติมชุดดูแลข้ออัตโนมัติ พ่อยืนยันว่าได้รับ", done: (s) => has(s, "packReceived") },
      { title: "Equipment + safety", titleTh: "อุปกรณ์ + ความปลอดภัย", hint: "Nurse photographs the bathroom; Krit buys the cane and grab bars; physio fits them", hintTh: "พยาบาลถ่ายรูปห้องน้ำ กฤษซื้อไม้เท้าและราวจับ นักกายภาพติดตั้ง", done: (s) => has(s, "caneFitted") },
    ],
    tiles: [
      { icon: "🦵", label: "Knee pain today", labelTh: "วันนี้ปวดเข่าแค่ไหน", action: "pain" },
      { icon: "🧘", label: "Today's stretches", labelTh: "ยืดเหยียดวันนี้", action: "stretches" },
      { icon: "📅", label: "My visits", labelTh: "นัดของฉัน", action: "visits" },
      { icon: "🆘", label: "Help", labelTh: "ขอความช่วยเหลือ", action: "help", danger: true },
    ],
    devices: [{ icon: "🆘", label: "Fall alarm (pendant)", action: "fall", danger: true }],
    team: [
      { id: "nurse-assess", who: "Nurse Jan", icon: "📹", label: "Home visit: record Timed Up and Go (19 s) + pain 7/10", available: () => true, done: (s) => s.assessments.length > 0 },
      { id: "physio-clip", who: "Physio Nok", icon: "🎬", label: "Upload post-session clip (knee bend 95° → 110°)", available: (s) => bought(s, "physio-plan"), done: (s) => has(s, "clipUploaded") },
      { id: "home-audit", who: "Nurse Jan", icon: "📸", label: "Home safety photo check (slippery bathroom)", available: (s) => s.assessments.length > 0, done: (s) => has(s, "homeAudit") },
      { id: "fit-cane", who: "Physio Nok", icon: "🦯", label: "Fit the cane + install grab bars, send photo", available: (s) => bought(s, "quad-cane"), done: (s) => has(s, "caneFitted") },
    ],
  },
};

export const shopItem = (id: ScenarioId, sku: string) => SCENARIOS[id].shop.find((i) => i.sku === sku)!;

const DAY = 86400000;
let n = 0;
const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
function at(dayOffset: number, time: string): string {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(Date.now() - dayOffset * DAY);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function seedScenario(id: ScenarioId, keep: Pick<AppState, "lang" | "forceDemo">): AppState {
  const sc = SCENARIOS[id];
  const readings: Reading[] = sc.readings.map((r) => ({ id: uid(), timestamp: at(r.dayOffset, r.time), sys: r.sys, dia: r.dia, pulse: r.pulse, source: "cuff", confirmed: true }));
  const checkins: CheckIn[] = sc.checkins.map(({ dayOffset, time, ...c }) => ({ ...c, id: uid(), timestamp: at(dayOffset, time) }));
  const now = new Date().toISOString();
  const orders: Order[] = sc.initialOrders.map((sku) => {
    const i = shopItem(id, sku);
    return { id: uid(), timestamp: at(20, "09:00"), sku, title: i.title, titleTh: i.titleTh, price: i.price, takeRate: i.takeRate, kind: i.kind };
  });
  return {
    version: 4,
    scenario: id,
    parent: { ...sc.parent },
    payer: { ...sc.payer },
    readings,
    checkins,
    assessments: [],
    orders,
    notices: [],
    chat: [
      {
        id: uid(),
        from: "bot",
        kind: "text",
        text: sc.greeting.th,
        textEn: sc.greeting.en,
        quick:
          id === "bp"
            ? [
                { label: "😊 ดี", labelEn: "😊 Good", value: "สบายดีจ้ะ" },
                { label: "😐 พอใช้", labelEn: "😐 OK", value: "พอใช้จ้ะ" },
                { label: "😟 ไม่ดี", labelEn: "😟 Not good", value: "ไม่ค่อยสบายจ้ะ" },
              ]
            : PAIN_CHIPS,
        timestamp: now,
      },
    ],
    feed: [],
    flags: {},
    ...keep,
  };
}

export const PAIN_CHIPS = [
  { label: "😀 นิดหน่อย (2)", labelEn: "😀 A little (2)", value: "pain:2" },
  { label: "😐 พอทน (5)", labelEn: "😐 Some (5)", value: "pain:5" },
  { label: "😣 ปวดมาก (7)", labelEn: "😣 A lot (7)", value: "pain:7" },
];
