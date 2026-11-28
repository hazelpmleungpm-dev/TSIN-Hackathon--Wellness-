"use client";
// Cross-screen effects. Every action on one phone shows up on the other:
//   payer (son/daughter) → parent's LINE chat
//   parent's devices (pillbox, cuff, pendant) → payer's dashboard
//   local care team (middle panel) → both
import { actions, currentStatus, getState, recordCheckin, recordReading, withRules } from "./store";
import { PAIN_CHIPS, SCENARIOS } from "./scenarios";
import type { CarePlan, ChatMessage, QuickReply } from "./types";

type Card = Omit<Extract<ChatMessage, { kind: "card" }>, "id" | "timestamp" | "from" | "kind">;

export const say = (th: string, en: string, quick?: QuickReply[]) => actions.chat({ from: "bot", kind: "text", text: th, textEn: en, quick });
export const card = (c: Card) => actions.chat({ from: "bot", kind: "card", ...c });

const time = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const who = () => {
  const s = getState();
  return { p: s.parent, payer: s.payer, sc: SCENARIOS[s.scenario] };
};

// ---------------- payer → parent ----------------

export function approvePlan(plan: CarePlan) {
  const { payer, sc } = who();
  actions.setParent({ carePlan: { ...plan, approvedAt: new Date().toISOString() } });
  actions.order("care-cycle");
  actions.feed("action", `${payer.nameTh}อนุมัติแผนดูแล 90 วัน`, `${payer.name} approved the 90-day care plan`);
  actions.chat({
    from: "bot",
    kind: "voice",
    src: "/demo/nurse-plan.m4a",
    sender: sc.nurse,
    caption: "สวัสดีค่ะแม่สมศรี ประไพเองนะคะ เป้าหมายความดันต่ำกว่า 130/80 ลดส้มตำใส่ปลาร้า และอย่าลืมยาบ่ายนะคะ กล่องยาจะร้องเตือนค่ะ",
    captionEn: "Hello Mae Somsri, it's Prapai. Your target is under 130/80. Go easy on som tam with pla ra, and don't forget the afternoon pill. Your pillbox will chime.",
  });
  actions.feed("team", `${sc.nurseTh}ส่งข้อความเสียงอธิบายแผนให้แม่ (ภาษาอีสาน)`, `${sc.nurse} sent Mum a voice note explaining the plan (Isan dialect)`);
}

const BUY_EFFECTS: Record<string, () => void> = {
  "meals-lowsalt": () => {
    card({ icon: "🍱", title: "ข้าวกล่องลดเค็มกำลังมา", titleEn: "Low-salt lunch boxes are coming", body: "ครัวบ้านข้าว ส่งจันทร์ พุธ ศุกร์ 11:30 น. ของขวัญจากพลอย 💛", bodyEn: "From Baan Khao kitchen: Mon, Wed, Fri at 11:30. A gift from Ploy 💛", tone: "good" });
    actions.notice({ icon: "🍱", th: "ข้าวกล่องลดเค็มเริ่มส่งวันจันทร์", en: "Low-salt lunches start Monday (Mon/Wed/Fri)", tone: "info" });
  },
  "heart-pack": () => {
    card({ icon: "💊", title: "มีวิตามินใหม่ในกล่องยา", titleEn: "New vitamin in your pillbox", body: "ช่องสีฟ้า กินพร้อมยาเช้า เภสัชกรตรวจแล้ว", bodyEn: "Blue compartment, with your morning pill. Checked by the pharmacist.", tone: "info" });
  },
  "nurse-visit": () => {
    const { sc, payer } = who();
    card({ icon: "🏡", title: `${sc.nurseTh}จะมาเยี่ยมวันนี้`, titleEn: `${sc.nurse} is visiting today`, body: `มาวัดความดันให้ตอน 4 โมงเย็น ${payer.nameTh}ส่งมาค่ะ 💛`, bodyEn: `She'll check your blood pressure at 4 pm. Sent by ${payer.name} 💛`, tone: "info" });
    actions.feed("team", `${sc.nurseTh}รับงานเยี่ยมบ้าน`, `${sc.nurse} accepted the home visit`);
  },
  teleconsult: () => {
    card({ icon: "🩺", title: "นัดคุยกับหมอพรุ่งนี้ 10:00", titleEn: "Doctor video call tomorrow, 10:00", body: "จะเตือนก่อน 10 นาทีนะคะ", bodyEn: "I'll remind you 10 minutes before.", tone: "info" });
  },
  escort: () => {
    card({ icon: "🚑", title: "รถพยาบาลและผู้ช่วยกำลังไป", titleEn: "Ambulance + escort on the way", body: "พลอยส่งความช่วยเหลือแล้ว ถึงในประมาณ 12 นาที นั่งพักไว้นะคะ", bodyEn: "Ploy sent help. Arriving in about 12 minutes. Stay seated and rest.", tone: "sos" });
    actions.feed("team", "รถพยาบาลออกจาก รพ.ศูนย์ขอนแก่น ถึงใน 12 นาที", "Ambulance dispatched from Khon Kaen Hospital, ETA 12 min");
    actions.notice({ icon: "🚑", th: "รถพยาบาลกำลังไป ถึงใน 12 นาที", en: "Ambulance + escort on the way, ETA 12 min", tone: "bad" });
  },
  "physio-plan": () => {
    card({ icon: "🧑‍⚕️", title: "นักกายภาพนก มาวันอังคารและศุกร์ 10:00", titleEn: "Physio Nok visits Tue + Fri, 10:00", body: "กฤษจองให้ครับ 💛 วันอื่นๆ ผมจะพายืดเหยียด 5 นาที", bodyEn: "Booked by Krit 💛. On other days I'll guide you through 5-minute stretches.", tone: "good" });
    stretchCard();
    actions.feed("team", "นักกายภาพนก (เชียงใหม่) รับงาน", "Physio Nok (Chiang Mai, certified) accepted the booking");
  },
  "joint-pack": () => {
    card({ icon: "📦", title: "ชุดดูแลข้ออยู่หน้าบ้านแล้ว", titleEn: "Your joint pack is on the porch", body: "แผงเช้าสีฟ้า แผงเย็นสีส้ม ไม่ต้องเดาขนาดยา", bodyEn: "Morning strip = blue, evening = orange. No guessing doses.", tone: "info", action: { id: "pack-received", label: "ได้รับแล้ว", labelEn: "Got it" } });
  },
  "quad-cane": () => {
    card({ icon: "🦯", title: "ไม้เท้าที่ปรับตามส่วนสูงของพ่อ", titleEn: "A walking stick fitted to your height", body: "นักกายภาพนกจะนำมาวันศุกร์", bodyEn: "Physio Nok brings it on Friday and sets the height.", tone: "info" });
  },
  "bath-safety": () => {
    card({ icon: "🛁", title: "ติดราวจับในห้องน้ำวันเสาร์", titleEn: "Bathroom grab bars on Saturday", body: "ช่างมาติดราวจับและแผ่นกันลื่น", bodyEn: "A technician installs grab bars and non-slip mats.", tone: "info" });
  },
};

export function buy(sku: string) {
  if (!actions.order(sku)) return;
  BUY_EFFECTS[sku]?.();
}

function stretchCard() {
  card({ icon: "🧘", title: "ยืดเหยียดวันนี้ 5 นาที", titleEn: "Today's 5-minute stretches", body: "เปิดลำโพง นั่งเก้าอี้ แล้วทำตามเสียงได้เลย", bodyEn: "Put it on speaker, sit on a chair and follow the voice.", tone: "info", action: { id: "stretches", label: "▶ เริ่ม", labelEn: "▶ Start" } });
}

export function askCheck() {
  const { payer, sc } = who();
  actions.feed("action", `${payer.nameTh}ขอให้${sc.parent.titleTh}เช็กอิน`, `${payer.name} asked ${sc.parent.title} to check in`);
  if (sc.id === "bp") {
    card({ icon: "🩺", title: "พลอยถามว่า: วัดความดันตอนนี้ได้ไหมคะ?", titleEn: "Ploy asks: could you check your blood pressure now?", body: "สวมปลอกแขนแล้วกดปุ่ม START", bodyEn: "Put on the cuff and press START.", tone: "info", action: { id: "cuff:151/95", label: "🩺 วัดเลย", labelEn: "🩺 Use my cuff" } });
  } else {
    say("กฤษถามว่า: วันนี้เข่าเป็นอย่างไรบ้างครับพ่อ?", "Krit asks: how's your knee today, Dad?", PAIN_CHIPS);
  }
}

export function sendLove() {
  const { payer, sc } = who();
  actions.feed("action", `${payer.nameTh}ส่งข้อความหา${sc.parent.titleTh}`, `${payer.name} sent ${sc.parent.title} a message`);
  if (sc.id === "bp") say("💛 จากพลอย: รักแม่นะคะ อย่าลืมยาบ่ายนะ 😘", "💛 From Ploy: Love you, Mum! Don't forget your afternoon pill 😘");
  else say("💛 จากกฤษ: ภูมิใจในตัวพ่อครับ ยืดเหยียดต่อไปนะ 💪", "💛 From Krit: Proud of you, Dad! Keep up the stretches 💪");
}

export function callParent() {
  const { payer, sc } = who();
  actions.feed("action", `${payer.nameTh}โทรหา${sc.parent.titleTh}`, `${payer.name} called ${sc.parent.title}`);
  card({ icon: "📞", title: `สายเข้าจาก${payer.nameTh}`, titleEn: `Incoming call from ${payer.name}`, body: "", bodyEn: "", tone: "good" });
}

// ---------------- parent devices → payer ----------------

export function openPillbox() {
  const s = getState();
  const vitamin = s.orders.some((o) => o.sku === "heart-pack");
  const slot = new Date().getHours() < 12 ? { th: "เช้า", en: "morning" } : { th: "บ่าย", en: "afternoon" };
  recordCheckin({ transcript: `เปิดกล่องยา${slot.th}`, transcriptEn: `Opened ${slot.en} pillbox`, symptoms: [], tookMeds: true });
  actions.flag("pillboxOpened");
  actions.feed("parent", `แม่เปิดฝากล่องยาอัจฉริยะ → บันทึกการกินยาอัตโนมัติ`, `Mum opened the smart pillbox lid → adherence logged automatically`);
  say(`💊 เปิดกล่องยาแล้ว เก่งมากค่ะ 👏`, `💊 Pillbox opened. Well done, Mae Somsri! 👏`);
  actions.notice({ icon: "✅", th: `แม่กินยา${slot.th}${vitamin ? "และวิตามิน" : ""}แล้ว ${time()}`, en: `Mum took her ${slot.en} meds${vitamin ? " & vitamin" : ""} at ${time()}`, tone: "good" });
}

export function takeCuffReading(sys: number, dia: number) {
  actions.feed("parent", `แม่ใช้เครื่องวัดความดันบลูทูธ → ส่งค่าอัตโนมัติ ${sys}/${dia}`, `Mum used the Bluetooth cuff → ${sys}/${dia} synced via the cellular hub`);
  const status = recordReading({ timestamp: new Date().toISOString(), sys, dia, pulse: 80, source: "cuff", confirmed: true });
  // The parent only gets encouragement; worrying news goes to the family.
  card({ icon: "🩺", title: `บันทึกความดัน ${sys}/${dia} แล้ว`, titleEn: `Reading saved: ${sys}/${dia}`, body: "เครื่องอ่านออกเสียงให้แล้ว ขอบคุณค่ะ 🌼", bodyEn: "Your cuff read it aloud. Thank you! 🌼", tone: "good" });
  const drift = status.hits.find((h) => h.ruleId === "Y4_BP_DRIFT");
  if (status.level === "red") actions.notice({ icon: "🔴", th: `ความดันแม่ ${sys}/${dia} สูงมาก`, en: `Mum's BP ${sys}/${dia} is high: act today`, tone: "bad" });
  else if (drift) {
    actions.flag("driftSeen");
    actions.notice({ icon: "🟡", th: "แจ้งเตือนสีเหลือง: ความดันขึ้นต่อเนื่อง 3 ครั้ง", en: "Yellow drift alert: BP up 3 readings in a row", tone: "warn" });
  } else actions.notice({ icon: "🩺", th: `ความดันแม่ ${sys}/${dia} ส่งจากเครื่องวัด`, en: `Mum's BP ${sys}/${dia} synced from her cuff`, tone: status.level === "green" ? "good" : "warn" });
}

function sos(kind: "pendant" | "fall") {
  const { sc, p } = who();
  const isFall = kind === "fall";
  withRules(() =>
    actions.addCheckin({
      transcript: isFall ? "เครื่องตรวจจับการล้ม" : "กดจี้ SOS: ปวดหัวมาก เวียนหัว",
      transcriptEn: isFall ? "Fall detected by pendant" : "SOS pendant: sudden severe headache and dizziness",
      symptoms: isFall ? ["fall", "help_button"] : ["help_button", "headache", "dizziness"],
    })
  );
  actions.flag("sos");
  actions.feed("parent", isFall ? `จี้ตรวจพบ${p.titleTh}หกล้ม` : `${p.titleTh}กดจี้ SOS (ไม่ต้องใช้หน้าจอ)`, isFall ? `Pendant detected a fall` : `${p.title} pressed the SOS pendant (no screen needed)`);
  actions.feed("team", `${sc.nurseTh}รับสายผ่านจี้ใน 20 วินาที ประเมินอาการ`, `${sc.nurse} answered on the pendant in 20 s and is triaging`);
  card({
    icon: "📞",
    title: `${sc.nurseTh}กำลังคุยกับคุณ`,
    titleEn: `${sc.nurse} is talking with you`,
    body: `อสม. กำลังไปถึงในประมาณ 15 นาที ถ้าแย่ลง โทร 1669`,
    bodyEn: `A village health volunteer is coming (about 15 min). If it gets worse, call 1669.`,
    tone: "sos",
  });
}
export const pressPendant = () => sos("pendant");
export const fallDetected = () => sos("fall");

export function reportPain(pain: number) {
  const { p } = who();
  recordCheckin({ transcript: `ปวดเข่า ${pain}/10`, transcriptEn: `Knee pain ${pain}/10`, symptoms: pain >= 4 ? ["pain"] : [], pain });
  actions.notice({ icon: "🦵", th: `วันนี้${p.titleTh}ปวดเข่า ${pain}/10`, en: `${p.title}'s knee pain today: ${pain}/10`, tone: pain >= 7 ? "warn" : "info" });
  if (pain >= 7) say("ขอบคุณที่บอกครับ ผมแจ้งกฤษแล้ว ประคบอุ่นและพักขาก่อนนะครับ", "Thanks for telling me. I've let Krit know. Try a warm compress and rest your leg.");
  else say("ดีขึ้นแล้ว เก่งมากครับ 👏", "That's better. Well done! 👏");
}

export function stretchesDone() {
  recordCheckin({ transcript: "ยืดเหยียดครบ 5 นาที", transcriptEn: "Finished 5-minute stretches", symptoms: [], exercise: true });
  actions.flag("stretchesDone");
  actions.feed("parent", "พ่อยืดเหยียดครบ 5 นาที (ผ่านลำโพง)", "Dad finished the 5-minute voice-guided stretches (speakerphone)");
  actions.notice({ icon: "🧘", th: "พ่อยืดเหยียดครบวันนี้", en: "Dad finished today's 5-minute stretches", tone: "good" });
  say("เก่งมากครับพ่อ 💪 พรุ่งนี้มาทำต่อนะครับ", "Great job, Dad 💪 Same time tomorrow!");
}

export function packReceived() {
  actions.flag("packReceived");
  actions.notice({ icon: "📦", th: "พ่อได้รับชุดดูแลข้อแล้ว เตือนเติมอีก 25 วัน", en: "Dad received his joint pack. Refill reminder in 25 days", tone: "good" });
  actions.feed("action", "จัดส่งสำเร็จ ตั้งเติมอัตโนมัติรอบหน้า", "Delivered. Auto-refill scheduled; gift prompt 5 days before it runs out");
}

// ---------------- local care team (middle panel) ----------------

export function teamAction(id: string) {
  const { sc } = who();
  switch (id) {
    case "nurse-arrives":
      actions.flag("nurseVisited");
      recordReading({ timestamp: new Date().toISOString(), sys: 138, dia: 86, pulse: 78, source: "manual", confirmed: true });
      actions.feed("team", "พยาบาลประไพถึงบ้านแม่ วัดความดัน 138/86 ตรวจยา", "Nurse Prapai at Mum's house: BP 138/86, checked her pills");
      actions.notice({ icon: "🏡", th: "พยาบาลประไพเยี่ยมแล้ว: 138/86 ย้ายยาบ่ายไปกินตอนเที่ยง", en: "Nurse Prapai visited: BP 138/86. Moved the afternoon pill to lunchtime so it's easier to remember", tone: "good" });
      say("ขอบคุณที่ต้อนรับพยาบาลประไพวันนี้นะคะ 💛", "Thank you for welcoming Nurse Prapai today 💛");
      break;
    case "volunteer-arrives":
      actions.flag("volunteerArrived");
      actions.feed("team", "อสม. สมชายถึงบ้านแม่แล้ว (11 นาที)", "Volunteer Somchai reached Mum in 11 min and is staying with her");
      actions.notice({ icon: "🛵", th: "อสม. สมชายอยู่กับแม่แล้ว", en: "Volunteer Somchai is with Mum now", tone: "info" });
      say("อสม. สมชายมาถึงแล้วค่ะ 💛", "Volunteer Somchai is here with you now 💛");
      break;
    case "nurse-assess":
      withRules(() => actions.addAssessment({ tugSeconds: 19, pain: 7, flexionDeg: 95 }));
      actions.feed("team", "พยาบาลจันทร์ถ่ายวิดีโอลุกเดิน 10 วินาที: 19 วินาที ปวด 7/10", "Nurse Jan recorded a 10-second Timed Up and Go video: 19 s, pain 7/10, knee bend 95°");
      actions.notice({ icon: "📋", th: "การ์ดประเมินการเคลื่อนไหวพร้อมแล้ว: เสี่ยงหกล้มสูง", en: "Mobility ScoreCard ready: high fall risk", tone: "warn" });
      say("ขอบคุณที่ให้พยาบาลจันทร์มาเช็กความแข็งแรงและการทรงตัววันนี้นะครับพ่อ 💪", "Thanks for the strength and balance check with Nurse Jan today, Por Chai 💪");
      break;
    case "physio-clip":
      actions.flag("clipUploaded");
      withRules(() => actions.addAssessment({ tugSeconds: 15, pain: 5, flexionDeg: 110 }));
      actions.feed("team", "นักกายภาพนกอัปโหลดคลิป 15 วินาที: งอเข่า 95° → 110°", "Physio Nok uploaded a 15-second clip: knee bend 95° → 110°");
      actions.notice({ icon: "🎬", th: "คลิปจากนักกายภาพ: งอเข่าได้ 110° (จาก 95°)", en: "Physio clip: Dad's knee now bends 110° (was 95°)", tone: "good" });
      break;
    case "home-audit":
      actions.flag("homeAudit");
      actions.feed("team", "พยาบาลจันทร์ถ่ายรูปบ้าน: พื้นห้องน้ำลื่น นั่งพื้นลุกยาก", "Nurse Jan's home photo check: slippery bathroom tiles, floor seating");
      actions.notice({ icon: "📸", th: "พื้นห้องน้ำลื่น แนะนำไม้เท้าสี่ขาและราวจับ", en: "Bathroom tiles are slippery. Recommended: quad cane + grab bars", tone: "warn" });
      break;
    case "fit-cane":
      actions.flag("caneFitted");
      withRules(() => {
        actions.addAssessment({ tugSeconds: 12.5, pain: 4, flexionDeg: 115 });
        actions.addCheckin({ transcript: "(นักกายภาพ) ปวด 4/10", transcriptEn: "(physio visit) pain 4/10", symptoms: [], pain: 4 });
      });
      actions.feed("team", "นักกายภาพนกปรับไม้เท้าและติดราวจับ ส่งรูปยืนยัน", "Physio Nok fitted the cane and the grab bars are in. Confirmation photo sent");
      actions.notice({ icon: "🦯", th: "รูปยืนยัน: พ่อใช้ไม้เท้าใหม่แล้ว ลุกเดิน 12.5 วินาที", en: "Photo: Dad using his new cane. Timed Up and Go now 12.5 s", tone: "good" });
      say("ไม้เท้าใหม่เหมาะกับพ่อมากครับ 🦯", "Your new walking stick suits you, Por Chai 🦯");
      break;
  }
  void sc;
}

// ---------------- card buttons in the parent chat ----------------

export function cardAction(id: string, msgId: string) {
  actions.updateChat(msgId, { done: true });
  if (id.startsWith("cuff:")) {
    const [sys, dia] = id.slice(5).split("/").map(Number);
    return takeCuffReading(sys, dia);
  }
  if (id === "stretches") return; // handled in the component (plays audio first)
  if (id === "pack-received") return packReceived();
  if (id === "took-pills") return openPillbox();
}

export function deviceAction(action: string) {
  if (action === "pillbox") return openPillbox();
  if (action === "pendant") return pressPendant();
  if (action === "fall") return fallDetected();
  if (action.startsWith("cuff:")) {
    const [sys, dia] = action.slice(5).split("/").map(Number);
    return takeCuffReading(sys, dia);
  }
}

export { stretchCard, currentStatus };
