// Generates the fake demo images in public/demo/ (run: node scripts/make-demo-assets.mjs).
// All people and numbers are made up. Uses sharp (installed with Next.js) to turn SVG into JPEG.
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../public/demo/", import.meta.url));
mkdirSync(out, { recursive: true });

function bpMonitor({ sys, dia, pulse, table, tilt }) {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 900 900">
  <defs>
    <linearGradient id="t" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${table[0]}"/><stop offset="1" stop-color="${table[1]}"/>
    </linearGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fbfbfa"/><stop offset="1" stop-color="#dcdcd8"/>
    </linearGradient>
    <linearGradient id="lcd" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c9d4c1"/><stop offset="1" stop-color="#aebba5"/>
    </linearGradient>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="10" dy="18" stdDeviation="16" flood-opacity="0.35"/></filter>
  </defs>
  <rect width="900" height="900" fill="url(#t)"/>
  <g transform="rotate(${tilt} 450 450)" filter="url(#s)">
    <rect x="170" y="110" width="560" height="690" rx="70" fill="url(#body)" stroke="#b9b9b3" stroke-width="3"/>
    <text x="450" y="175" font-family="Helvetica" font-size="26" fill="#7b7f86" text-anchor="middle" letter-spacing="3">AUTOMATIC BLOOD PRESSURE MONITOR</text>
    <rect x="230" y="205" width="440" height="420" rx="22" fill="url(#lcd)" stroke="#8d977f" stroke-width="4"/>
    <text x="255" y="255" font-family="Helvetica" font-size="26" fill="#3d4436">SYS</text>
    <text x="255" y="282" font-family="Helvetica" font-size="18" fill="#3d4436">mmHg</text>
    <text x="645" y="350" font-family="Menlo, monospace" font-weight="bold" font-size="150" fill="#1f251b" text-anchor="end">${sys}</text>
    <line x1="250" y1="375" x2="650" y2="375" stroke="#8d977f" stroke-width="2"/>
    <text x="255" y="420" font-family="Helvetica" font-size="26" fill="#3d4436">DIA</text>
    <text x="255" y="447" font-family="Helvetica" font-size="18" fill="#3d4436">mmHg</text>
    <text x="645" y="505" font-family="Menlo, monospace" font-weight="bold" font-size="130" fill="#1f251b" text-anchor="end">${dia}</text>
    <line x1="250" y1="530" x2="650" y2="530" stroke="#8d977f" stroke-width="2"/>
    <text x="255" y="580" font-family="Helvetica" font-size="24" fill="#3d4436">PULSE /min</text>
    <text x="645" y="600" font-family="Menlo, monospace" font-weight="bold" font-size="70" fill="#1f251b" text-anchor="end">${pulse}</text>
    <circle cx="450" cy="715" r="52" fill="#3b6fb6" stroke="#2c548c" stroke-width="4"/>
    <text x="450" y="725" font-family="Helvetica" font-weight="bold" font-size="26" fill="#fff" text-anchor="middle">START</text>
    <rect x="270" y="700" width="70" height="30" rx="15" fill="#c9c9c3"/>
    <rect x="560" y="700" width="70" height="30" rx="15" fill="#c9c9c3"/>
  </g>
</svg>`;
}

const MUM_SHEET = {
  person: "ชื่อ: นางสมศรี ใจดี (ตัวอย่าง)     อายุ 62 ปี     เพศ หญิง",
  date: "วันที่ตรวจ: 2 ต.ค. 2569",
  rows: [
    ["ความดันโลหิต (Blood pressure)", "145/92", "mmHg", "&lt; 140/90"],
    ["น้ำตาลในเลือดขณะอดอาหาร (FBS)", "98", "mg/dL", "70-99"],
    ["น้ำตาลสะสม (HbA1c)", "5.6", "%", "&lt; 5.7"],
    ["คอเลสเตอรอล LDL", "138", "mg/dL", "&lt; 130"],
    ["ครีเอตินีน (Creatinine)", "0.9", "mg/dL", "0.5-1.1"],
    ["น้ำหนัก / ส่วนสูง", "58 / 152", "kg / cm", ""],
    ["ดัชนีมวลกาย (BMI)", "25.1", "kg/m²", "18.5-22.9"],
  ],
  diagnosis: "การวินิจฉัย: ความดันโลหิตสูงระยะที่ 1 (Stage 1 hypertension) ควรลดเค็ม และวัดความดันที่บ้าน",
  meds: "ยา: แอมโลดิพีน 5 มก. หลังอาหารเช้า · ไฮโดรคลอโรไทอะไซด์ 25 มก. บ่ายสองโมง",
};

// Dad: fictional, keep in sync with DEMO_REPORT_DAD in lib/demo-cache.ts
const DAD_SHEET = {
  person: "ชื่อ: นายสมชาย ใจดี (ตัวอย่าง)     อายุ 66 ปี     เพศ ชาย",
  date: "วันที่ตรวจ: 2 ต.ค. 2569",
  rows: [
    ["ความดันโลหิต (Blood pressure)", "136/84", "mmHg", "&lt; 140/90"],
    ["น้ำตาลในเลือดขณะอดอาหาร (FBS)", "92", "mg/dL", "70-99"],
    ["คอเลสเตอรอล LDL", "118", "mg/dL", "&lt; 130"],
    ["ค่าการอักเสบ ESR", "16", "mm/hr", "0-20"],
    ["เอกซเรย์ข้อเข่า (Knee X-ray)", "KL 2-3", "", "ข้อเข่าเสื่อม 2 ข้าง"],
    ["น้ำหนัก / ส่วนสูง", "74 / 164", "kg / cm", ""],
    ["ดัชนีมวลกาย (BMI)", "27.5", "kg/m²", "18.5-22.9"],
  ],
  diagnosis: "การวินิจฉัย: ข้อเข่าเสื่อม 2 ข้าง (Knee OA) ขวามากกว่าซ้าย ปวดเวลาลุกนั่ง ขึ้นบันได",
  meds: "ยา: พาราเซตามอล 500 มก. เวลาปวด (ไม่เกิน 8 เม็ด/วัน) · เจลไดโคลฟีแนค ทาเข่าเช้า-เย็น",
};

function report({ person, date, rows, diagnosis, meds } = MUM_SHEET) {
  const rowSvg = rows
    .map(
      ([name, val, unit, ref], i) => `
    <rect x="70" y="${470 + i * 74}" width="1060" height="74" fill="${i % 2 ? "#ffffff" : "#f4f6f8"}"/>
    <text x="95" y="${517 + i * 74}" font-family="Thonburi, Tahoma" font-size="28" fill="#222">${name}</text>
    <text x="760" y="${517 + i * 74}" font-family="Helvetica" font-weight="bold" font-size="30" fill="#111" text-anchor="end">${val}</text>
    <text x="790" y="${517 + i * 74}" font-family="Helvetica" font-size="24" fill="#555">${unit}</text>
    <text x="1105" y="${517 + i * 74}" font-family="Helvetica" font-size="24" fill="#555" text-anchor="end">${ref}</text>`
    )
    .join("");
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600">
  <rect width="1200" height="1600" fill="#fdfdfb"/>
  <rect x="0" y="0" width="1200" height="150" fill="#2f6f8f"/>
  <text x="70" y="90" font-family="Thonburi, Tahoma" font-weight="bold" font-size="46" fill="#fff">สรุปผลการตรวจสุขภาพ (ใบจำหน่าย)</text>
  <text x="70" y="128" font-family="Helvetica" font-size="24" fill="#d8e9f2">Check-up discharge summary · DEMO DOCUMENT · NOT A REAL PATIENT</text>
  <text x="70" y="230" font-family="Thonburi, Tahoma" font-size="30" fill="#222">${person}</text>
  <text x="70" y="280" font-family="Thonburi, Tahoma" font-size="30" fill="#222">หน่วยบริการ: โรงพยาบาลส่งเสริมสุขภาพตำบล (ตัวอย่าง) จ.ขอนแก่น</text>
  <text x="70" y="330" font-family="Thonburi, Tahoma" font-size="30" fill="#222">${date}</text>
  <rect x="70" y="400" width="1060" height="70" fill="#2f6f8f"/>
  <text x="95" y="445" font-family="Thonburi, Tahoma" font-weight="bold" font-size="28" fill="#fff">รายการตรวจ</text>
  <text x="760" y="445" font-family="Thonburi, Tahoma" font-weight="bold" font-size="28" fill="#fff" text-anchor="end">ผล</text>
  <text x="790" y="445" font-family="Thonburi, Tahoma" font-weight="bold" font-size="28" fill="#fff">หน่วย</text>
  <text x="1105" y="445" font-family="Thonburi, Tahoma" font-weight="bold" font-size="28" fill="#fff" text-anchor="end">ค่าอ้างอิง</text>
  ${rowSvg}
  <text x="70" y="1100" font-family="Thonburi, Tahoma" font-size="28" fill="#222">${diagnosis}</text>
  <text x="70" y="1150" font-family="Thonburi, Tahoma" font-size="28" fill="#222">${meds}</text>
  <text x="70" y="1520" font-family="Helvetica" font-size="22" fill="#999">Generated for a hackathon demo. Fictional person and values.</text>
</svg>`;
}

const monitors = [
  { file: "bp-high.jpg", sys: 165, dia: 100, pulse: 88, table: ["#a87a52", "#7d5536"], tilt: -4 },
  { file: "bp-normal.jpg", sys: 128, dia: 82, pulse: 76, table: ["#c9b79c", "#a8957a"], tilt: 3 },
  { file: "bp-very-high.jpg", sys: 182, dia: 112, pulse: 96, table: ["#8a8f96", "#5f646b"], tilt: -2 },
];

for (const m of monitors) {
  await sharp(Buffer.from(bpMonitor(m))).jpeg({ quality: 82 }).toFile(out + m.file);
  console.log("wrote", m.file);
}
await sharp(Buffer.from(report())).jpeg({ quality: 85 }).toFile(out + "discharge-sheet.jpg");
console.log("wrote discharge-sheet.jpg");
await sharp(Buffer.from(report(DAD_SHEET))).jpeg({ quality: 85 }).toFile(out + "discharge-sheet-dad.jpg");
console.log("wrote discharge-sheet-dad.jpg");
