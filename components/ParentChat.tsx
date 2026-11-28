"use client";
// Parent side: a LINE-style chat. Almost no UI: big buttons, voice first,
// numbers read back to confirm, encouragement only (worrying news goes to the family).
import { useEffect, useRef, useState } from "react";
import { actions, apiFetch, getState, recordCheckin, recordReading, useAppState } from "@/lib/store";
import { hasRedFlag, matchMood, matchSymptoms, matchTookMeds, SYMPTOM_LABELS } from "@/lib/symptoms";
import { PAIN_CHIPS, SCENARIOS } from "@/lib/scenarios";
import { card, cardAction, openPillbox, pressPendant, reportPain, say, stretchCard, stretchesDone } from "@/lib/flows";
import type { ChatMessage, CheckinResult, QuickReply, ReadBpResult } from "@/lib/types";
import { fmtTime, toDataUrl, useT } from "./ui";

const DEMO_PHOTOS = [
  { id: "bp-high", src: "/demo/bp-high.jpg", label: "165/100" },
  { id: "bp-normal", src: "/demo/bp-normal.jpg", label: "128/82" },
  { id: "bp-very-high", src: "/demo/bp-very-high.jpg", label: "182/112" },
];
const DEMO_VOICE = { id: "voice-dizzy", src: "/demo/voice-dizzy.m4a" };

const MOOD_CHIPS: QuickReply[] = [
  { label: "😊 ดี", labelEn: "😊 Good", value: "สบายดีจ้ะ" },
  { label: "😐 พอใช้", labelEn: "😐 OK", value: "พอใช้จ้ะ" },
  { label: "😟 ไม่ดี", labelEn: "😟 Not good", value: "ไม่ค่อยสบายจ้ะ" },
];
const SYMPTOM_CHIPS: QuickReply[] = [
  { label: "เวียนหัว", labelEn: "Dizzy", value: "เวียนหัว" },
  { label: "ปวดหัว", labelEn: "Headache", value: "ปวดหัว" },
  { label: "นอนไม่หลับ", labelEn: "Poor sleep", value: "นอนไม่ค่อยหลับ" },
  { label: "เจ็บหน้าอก", labelEn: "Chest pain", value: "เจ็บหน้าอก" },
  { label: "ไม่มีอาการ", labelEn: "None", value: "ไม่มีอาการจ้ะ" },
];
const MEDS_CHIPS: QuickReply[] = [
  { label: "💊 กินแล้ว", labelEn: "💊 Taken", value: "กินยาแล้วจ้ะ" },
  { label: "ยังไม่ได้กิน", labelEn: "Not yet", value: "ยังไม่ได้กินยาจ้ะ" },
];
const ALL_CHIPS = [...MOOD_CHIPS, ...SYMPTOM_CHIPS, ...MEDS_CHIPS];

function speak(text: string, lang: "th" | "en") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ""));
  u.lang = lang === "th" ? "th-TH" : "en-GB";
  u.rate = 0.95;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export default function ParentChat() {
  const s = useAppState();
  const { t, lang } = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [sheet, setSheet] = useState<null | "photo" | "voice">(null);
  const [menuOpen, setMenuOpen] = useState(true);
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const chatLen = s?.chat.length ?? 0;
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [chatLen, busy]);

  if (!s) return <div className="h-full bg-chat" />;
  const sc = SCENARIOS[s.scenario];
  const p = s.parent;

  // ---------- flows ----------

  function emergency(reason: { th: string; en: string }) {
    actions.chat({ from: "bot", kind: "emergency" });
    actions.feed("rule", `ฉุกเฉิน: ${reason.th} → แจ้งครอบครัวและผู้ดูแลในพื้นที่ พร้อมตำแหน่ง`, `EMERGENCY: ${reason.en} → family + local carer alerted with location`);
    actions.feed("action", "ไม่มีการแชทกับ AI ในภาวะฉุกเฉิน แสดงปุ่มโทร 1669 ก่อน", "No AI chat in an emergency; 1669 shown first");
    actions.notice({ icon: "🆘", th: `${p.titleTh}แจ้งอาการอันตราย: ${reason.th}`, en: `${p.title} reported a red-flag symptom: ${reason.en}`, tone: "bad" });
  }

  function nextQuestion() {
    const st = getState();
    if (st.scenario === "knee") return;
    const today = new Date().toDateString();
    const medsAnswered = st.checkins.some((c) => new Date(c.timestamp).toDateString() === today && c.tookMeds != null);
    const readingToday = st.readings.some((r) => r.confirmed && new Date(r.timestamp).toDateString() === today);
    if (!medsAnswered) return say("กินยาเช้าแล้วหรือยังคะ? 💊", "Have you taken your morning pill? 💊", MEDS_CHIPS);
    if (!readingToday) return say("วัดความดันแล้วส่งรูปหน้าจอมา หรือใช้เครื่องวัดบลูทูธก็ได้ค่ะ 📷", "Check your blood pressure: use your Bluetooth cuff, or send a photo of the screen 📷");
    say("วันนี้ครบแล้วค่ะ เก่งมากเลยค่ะคุณแม่ 🌼", "All done for today. Well done, Mae Somsri 🌼");
  }

  async function handleCheckin(transcript: string, result?: CheckinResult) {
    const symptoms = result?.symptoms ?? matchSymptoms(transcript);
    const tookMeds = result?.tookMeds ?? matchTookMeds(transcript);
    const mood = result?.mood ?? matchMood(transcript, symptoms);
    recordCheckin({ transcript, transcriptEn: result?.transcriptEn, symptoms, tookMeds: tookMeds ?? undefined, mood: mood ?? undefined, pain: result?.pain ?? undefined });

    if (hasRedFlag(symptoms)) {
      const red = symptoms.filter((x) => hasRedFlag([x]));
      return emergency({ th: red.map((r) => SYMPTOM_LABELS[r].th).join(", "), en: red.map((r) => SYMPTOM_LABELS[r].en).join(", ") });
    }
    if (symptoms.length > 0 || mood) {
      actions.notice({
        icon: mood === "good" ? "😊" : "💬",
        th: `${p.titleTh}เช็กอิน: "${transcript}"`,
        en: `${p.title} checked in: "${result?.transcriptEn ?? (symptoms.length ? symptoms.map((x) => SYMPTOM_LABELS[x].en).join(", ") : mood)}"`,
        tone: mood === "good" ? "good" : "info",
      });
    }

    const isMoodOnly = /^(สบายดีจ้ะ|พอใช้จ้ะ|ไม่ค่อยสบายจ้ะ)$/.test(transcript);
    if (isMoodOnly && mood !== "good") return say("มีอาการอะไรไหมคะ? กดเลือก หรือกดไมค์เล่าให้ฟังได้เลยค่ะ 🎤", "Any symptoms? Tap one, or press the mic and tell me 🎤", SYMPTOM_CHIPS);
    if (symptoms.length > 0) {
      say(
        `ขอบคุณที่เล่าให้ฟังนะคะ (${symptoms.map((x) => SYMPTOM_LABELS[x].th).join(", ")}) ห่วงใยบอก${s!.payer.nameTh}ให้แล้วค่ะ 💛`,
        `Thank you for telling me (${symptoms.map((x) => SYMPTOM_LABELS[x].en).join(", ")}). I've let ${s!.payer.name} know 💛`
      );
    } else if (mood === "good") say("ดีใจด้วยค่ะ 🌼", "Lovely to hear 🌼");
    if (tookMeds === false) {
      card({ icon: "💊", title: "อย่าลืมกินยานะคะ", titleEn: "Don't forget your pill", body: "ยาอยู่ในกล่องยาช่องเช้า", bodyEn: "It's in the morning compartment of your pillbox.", tone: "info", action: { id: "took-pills", label: "💊 กินแล้ว", labelEn: "💊 Taken" } });
      return;
    }
    if (tookMeds === true) say("เก่งมากค่ะ 👏", "Well done 👏");
    nextQuestion();
  }

  async function sendText(value: string, shown?: string) {
    const v = value.trim();
    if (!v) return;
    if (v.startsWith("pain:")) {
      const n = Number(v.slice(5));
      actions.chat({ from: "parent", kind: "text", text: shown ?? `${n}/10` });
      return reportPain(n);
    }
    actions.chat({ from: "parent", kind: "text", text: shown ?? v });
    actions.feed("parent", `${p.titleTh}ส่งข้อความ: "${v}"`, `${p.title} wrote: "${shown ?? v}"`);

    // typed BP like "150/90" -> manual reading (already confirmed by typing it)
    const bp = v.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    if (bp) {
      const sys = Number(bp[1]);
      const dia = Number(bp[2]);
      recordReading({ timestamp: new Date().toISOString(), sys, dia, source: "manual", confirmed: true });
      say(`บันทึกความดัน ${sys}/${dia} แล้วค่ะ ขอบคุณค่ะ 🌼`, `Saved your reading ${sys}/${dia}. Thank you 🌼`);
      return nextQuestion();
    }
    // quick-reply chips are matched locally (instant); free text goes to the AI
    if (ALL_CHIPS.some((c) => c.value === v)) return handleCheckin(v);

    setBusy(t("กำลังอ่านข้อความ…", "Reading your message…"));
    try {
      const form = new FormData();
      form.append("text", v);
      const res = await apiFetch("/api/checkin", { method: "POST", body: form });
      const out = (await res.json()) as CheckinResult;
      actions.feed("ai", `AI สรุป: อาการ [${out.symptoms.join(", ") || "-"}], กินยา: ${out.tookMeds ?? "-"}`, `AI extracted: symptoms [${out.symptoms.join(", ") || "none"}], took meds: ${out.tookMeds ?? "n/a"} (${out.source})`);
      await handleCheckin(v, out);
    } catch {
      await handleCheckin(v);
    } finally {
      setBusy(null);
    }
  }

  async function sendVoice(blob: Blob, src: string, demoId?: string) {
    actions.chat({ from: "parent", kind: "voice", src });
    actions.feed("parent", `${p.titleTh}ส่งข้อความเสียง`, `${p.title} sent a voice note`);
    setBusy(t("กำลังฟังข้อความเสียง…", "Listening to the voice note…"));
    try {
      const form = new FormData();
      form.append("audio", blob, demoId ? `${demoId}.m4a` : "voice.webm");
      if (demoId) form.append("demoId", demoId);
      const res = await apiFetch("/api/checkin", { method: "POST", body: form });
      if (!res.ok) throw new Error("no transcript");
      const out = (await res.json()) as CheckinResult;
      actions.feed("ai", `AI ถอดเสียง: "${out.transcript}"`, `AI transcribed the Thai voice note: "${out.transcriptEn ?? out.transcript}" (${out.source})`);
      actions.feed("ai", `AI สรุป: อาการ [${out.symptoms.join(", ")}], กินยา: ${out.tookMeds ?? "-"}`, `AI extracted: symptoms [${out.symptoms.join(", ") || "none"}], took meds: ${out.tookMeds ?? "n/a"}`);
      say(`ห่วงใยได้ยินว่า: "${out.transcript}"`, `I heard: "${out.transcriptEn ?? out.transcript}"`);
      await handleCheckin(out.transcript, out);
    } catch {
      say("ขอโทษค่ะ ฟังไม่ชัด ลองพิมพ์หรือกดปุ่มแทนได้นะคะ", "Sorry, I couldn't hear that clearly. Try typing or the buttons instead.", MOOD_CHIPS);
    } finally {
      setBusy(null);
    }
  }

  async function sendPhoto(src: string, file?: File, demoId?: string) {
    setSheet(null);
    actions.chat({ from: "parent", kind: "image", src });
    actions.feed("parent", `${p.titleTh}ส่งรูปเครื่องวัดความดัน`, `${p.title} sent a photo of the BP monitor`);
    setBusy(t("กำลังอ่านตัวเลขจากรูป…", "Reading the numbers in the photo…"));
    try {
      const image = await toDataUrl(file ?? src);
      const res = await apiFetch("/api/read-bp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image, demoId }) });
      if (!res.ok) throw new Error("unreadable");
      const out = (await res.json()) as ReadBpResult;
      actions.feed("ai", `AI อ่านรูป: ${out.sys}/${out.dia} ชีพจร ${out.pulse ?? "-"}`, `AI read the photo: ${out.sys}/${out.dia}, pulse ${out.pulse ?? "n/a"} (${out.source})`);
      actions.chat({ from: "bot", kind: "confirm-bp", readingDraft: { timestamp: new Date().toISOString(), sys: out.sys, dia: out.dia, pulse: out.pulse ?? undefined, source: "photo" } });
    } catch {
      say("ขอโทษค่ะ อ่านตัวเลขไม่ชัด พิมพ์ตัวเลขมาได้เลยค่ะ เช่น 150/90", "Sorry, I couldn't read the numbers. Type them instead, e.g. 150/90");
    } finally {
      setBusy(null);
    }
  }

  function answerBp(m: Extract<ChatMessage, { kind: "confirm-bp" }>, yes: boolean) {
    actions.updateChat(m.id, { answered: yes ? "yes" : "no" });
    actions.chat({ from: "parent", kind: "text", text: yes ? t("ใช่", "Yes") : t("ไม่ใช่", "No") });
    if (yes) {
      actions.feed("parent", `${p.titleTh}ยืนยันค่า ${m.readingDraft.sys}/${m.readingDraft.dia}`, `${p.title} confirmed ${m.readingDraft.sys}/${m.readingDraft.dia}`);
      recordReading({ ...m.readingDraft, timestamp: new Date().toISOString(), confirmed: true });
      actions.notice({ icon: "🩺", th: `ความดัน${p.titleTh} ${m.readingDraft.sys}/${m.readingDraft.dia} (จากรูป)`, en: `${p.title}'s BP ${m.readingDraft.sys}/${m.readingDraft.dia} (from photo)`, tone: "info" });
      say("บันทึกแล้วค่ะ ขอบคุณค่ะ 🌼", "Saved. Thank you 🌼");
      nextQuestion();
    } else {
      actions.feed("parent", "ค่าที่อ่านไม่ถูก → ไม่บันทึก", "Reading marked wrong → not saved");
      say("ขอโทษค่ะ พิมพ์ตัวเลขที่ถูกต้องมาได้เลยค่ะ เช่น 150/90", "Sorry. Type the right numbers, e.g. 150/90");
    }
  }

  function playStretches(msgId: string) {
    audioRef.current?.pause();
    const a = new Audio("/demo/stretches.m4a");
    audioRef.current = a;
    void a.play().catch(() => {});
    actions.updateChat(msgId, { done: true });
    a.onended = () => stretchesDone();
    // in a live demo don't wait for the whole clip
    setTimeout(() => {
      if (!a.ended) {
        a.pause();
        stretchesDone();
      }
    }, 3500);
  }

  function onCard(id: string, msgId: string) {
    if (id === "stretches") return playStretches(msgId);
    cardAction(id, msgId);
  }

  function tile(action: string) {
    switch (action) {
      case "feel":
        return say("วันนี้รู้สึกอย่างไรบ้างคะ?", "How are you feeling today?", MOOD_CHIPS);
      case "photo":
        return setSheet("photo");
      case "pills":
        actions.chat({ from: "parent", kind: "text", text: t("💊 กินยาแล้ว", "💊 Took my pills") });
        return openPillbox();
      case "help":
        actions.chat({ from: "parent", kind: "text", text: t("🆘 ขอความช่วยเหลือ", "🆘 Help") });
        return pressPendant();
      case "pain":
        return say("วันนี้ปวดเข่าแค่ไหนครับ?", "How much does your knee hurt today?", PAIN_CHIPS);
      case "stretches":
        return stretchCard();
      case "visits": {
        const st = getState();
        const physio = st.orders.some((o) => o.sku === "physio-plan");
        return say(
          physio ? "นัดของพ่อ: นักกายภาพนก อังคารและศุกร์ 10:00" : "ยังไม่มีนัดครับ กฤษจะจองให้",
          physio ? "Your visits: Physio Nok, Tue + Fri at 10:00" : "No visits booked yet. Krit can book them for you."
        );
      }
    }
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        void sendVoice(blob, URL.createObjectURL(blob));
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
    } catch {
      say("เปิดไมโครโฟนไม่ได้ค่ะ ลองใช้คลิปเสียงตัวอย่าง หรือพิมพ์แทน", "Couldn't open the microphone. Use the sample clip or type instead.");
    }
  }
  function stopRecording() {
    recRef.current?.stop();
    recRef.current = null;
    setRecording(false);
    setSheet(null);
  }
  async function sendDemoVoice() {
    setSheet(null);
    const blob = await (await fetch(DEMO_VOICE.src)).blob();
    await sendVoice(blob, DEMO_VOICE.src, DEMO_VOICE.id);
  }

  const last = s.chat.at(-1);
  const chips = last && last.from === "bot" && last.kind === "text" ? last.quick : undefined;

  // ---------- render ----------

  return (
    <div className="relative flex h-full flex-col bg-chat font-looped text-[17px] leading-snug text-[#1d2440]">
      <header className="flex items-center gap-3 bg-indigo px-4 pb-3 pt-9 text-white">
        <span className="grid size-10 place-items-center rounded-full bg-marigold text-xl" aria-hidden>
          🌼
        </span>
        <div className="min-w-0">
          <p className="font-semibold leading-tight">{t("ห่วงใย", "Huang Yai")}</p>
          <p className="text-sm text-white/75">{t(`ผู้ช่วยดูแลสุขภาพของ${p.titleTh}${p.nameTh}`, `Health helper for ${p.title === "Mum" ? "Mae" : "Por"} ${p.name}`)}</p>
        </div>
      </header>

      <div ref={listRef} className="scroll-thin flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite">
        {s.chat.map((m) => (
          <Bubble key={m.id} m={m} lang={lang} onBp={answerBp} onCard={onCard} />
        ))}
        {busy && (
          <div className="pop-in flex items-center gap-2 text-base text-muted">
            <span className="inline-flex gap-1" aria-hidden>
              <span className="size-2 animate-bounce rounded-full bg-indigo/50" />
              <span className="size-2 animate-bounce rounded-full bg-indigo/50 [animation-delay:120ms]" />
              <span className="size-2 animate-bounce rounded-full bg-indigo/50 [animation-delay:240ms]" />
            </span>
            {busy}
          </div>
        )}
      </div>

      {chips && !busy && (
        <div className="flex gap-2 overflow-x-auto px-3 pb-2">
          {chips.map((c) => (
            <button
              key={c.value}
              onClick={() => sendText(c.value, lang === "th" ? c.label : c.labelEn)}
              className="shrink-0 rounded-full border-2 border-indigo bg-paper px-4 py-2 font-medium text-indigo active:scale-95"
            >
              {lang === "th" ? c.label : c.labelEn}
            </button>
          ))}
        </div>
      )}

      <form
        className="flex items-center gap-1.5 border-t border-line bg-paper px-2 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          void sendText(text);
          setText("");
        }}
      >
        <button type="button" onClick={() => setMenuOpen((o) => !o)} className="grid size-10 place-items-center rounded-full text-xl text-indigo hover:bg-indigo-faint" aria-label={t("เมนู", "Menu")}>
          {menuOpen ? "⌄" : "☰"}
        </button>
        {sc.id === "bp" && (
          <button type="button" onClick={() => setSheet("photo")} className="grid size-10 place-items-center rounded-full text-xl hover:bg-indigo-faint" aria-label={t("ส่งรูป", "Send photo")}>
            📷
          </button>
        )}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("พิมพ์ข้อความ…", "Type a message…")}
          className="min-w-0 flex-1 rounded-full bg-indigo-faint px-4 py-2 text-[16px] outline-none focus:ring-2 focus:ring-marigold"
        />
        {text ? (
          <button type="submit" className="grid size-10 place-items-center rounded-full bg-indigo text-white" aria-label={t("ส่ง", "Send")}>
            ➤
          </button>
        ) : (
          <button type="button" onClick={() => setSheet("voice")} className="grid size-10 place-items-center rounded-full bg-marigold text-xl" aria-label={t("ข้อความเสียง", "Voice message")}>
            🎤
          </button>
        )}
      </form>

      {menuOpen && (
        <nav className="grid grid-cols-2 gap-2 bg-indigo-faint p-2" aria-label={t("เมนูหลัก", "Main menu")}>
          {sc.tiles.map((tl) => (
            <button
              key={tl.action}
              onClick={() => tile(tl.action)}
              className={`flex min-h-14 items-center gap-2 rounded-2xl px-3 py-2.5 text-left font-semibold active:scale-[0.97] ${tl.danger ? "bg-bad text-white" : "bg-paper text-indigo"}`}
            >
              <span className="text-2xl" aria-hidden>
                {tl.icon}
              </span>
              <span className="leading-tight">{t(tl.labelTh, tl.label)}</span>
            </button>
          ))}
        </nav>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void sendPhoto(URL.createObjectURL(f), f);
          e.target.value = "";
        }}
      />

      {sheet && (
        <div className="absolute inset-0 z-20 flex items-end bg-indigo/40" onClick={() => !recording && setSheet(null)}>
          <div className="pop-in w-full rounded-t-3xl bg-paper p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            {sheet === "photo" ? (
              <>
                <p className="mb-3 font-semibold">{t("ส่งรูปหน้าจอเครื่องวัดความดัน", "Send a photo of the BP monitor")}</p>
                <div className="mb-3 grid grid-cols-3 gap-2">
                  {DEMO_PHOTOS.map((ph) => (
                    <button key={ph.id} onClick={() => sendPhoto(ph.src, undefined, ph.id)} className="overflow-hidden rounded-xl border-2 border-line hover:border-marigold">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={ph.src} alt={`Sample ${ph.label}`} className="aspect-square w-full object-cover" />
                      <span className="block py-1 text-sm text-muted">{ph.label}</span>
                    </button>
                  ))}
                </div>
                <button onClick={() => fileRef.current?.click()} className="w-full rounded-full border-2 border-indigo py-3 font-medium">
                  {t("เลือกรูปจากเครื่อง", "Choose a photo")}
                </button>
              </>
            ) : (
              <>
                <p className="mb-3 font-semibold">{t("ส่งข้อความเสียง", "Send a voice message")}</p>
                {recording ? (
                  <button onClick={stopRecording} className="mb-3 w-full rounded-full bg-bad py-4 text-lg font-semibold text-white">
                    ⏹ {t("หยุดและส่ง", "Stop and send")}
                  </button>
                ) : (
                  <button onClick={startRecording} className="mb-3 w-full rounded-full bg-marigold py-4 text-lg font-semibold">
                    🎤 {t("กดเพื่อพูด", "Tap to talk")}
                  </button>
                )}
                <button onClick={sendDemoVoice} disabled={recording} className="w-full rounded-full border-2 border-indigo py-3 font-medium disabled:opacity-40">
                  ▶ {t("ใช้คลิปเสียงตัวอย่าง (\"เวียนหัว…\")", "Use the sample Thai clip (\"a bit dizzy…\")")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Bubble({
  m,
  lang,
  onBp,
  onCard,
}: {
  m: ChatMessage;
  lang: "th" | "en";
  onBp: (m: Extract<ChatMessage, { kind: "confirm-bp" }>, yes: boolean) => void;
  onCard: (actionId: string, msgId: string) => void;
}) {
  const mine = m.from === "parent";
  const tx = (th: string, en?: string) => (lang === "en" && en ? en : th);
  const time = <span className="self-end text-[11px] text-muted">{fmtTime(m.timestamp, lang)}</span>;
  const row = (child: React.ReactNode) => (
    <div className={`pop-in flex items-end gap-1.5 ${mine ? "flex-row-reverse" : ""}`}>
      {!mine && (
        <span className="grid size-8 shrink-0 place-items-center self-start rounded-full bg-marigold text-base" aria-hidden>
          🌼
        </span>
      )}
      {child}
      {time}
    </div>
  );

  switch (m.kind) {
    case "text": {
      const shown = tx(m.text, m.textEn);
      return row(
        <div className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 ${mine ? "rounded-br-sm bg-marigold-soft" : "rounded-tl-sm bg-paper"}`}>
          {shown}
          {!mine && (
            <button onClick={() => speak(shown, lang)} className="ml-1 align-middle text-sm opacity-50 hover:opacity-100" aria-label="Read aloud">
              🔊
            </button>
          )}
        </div>
      );
    }
    case "image":
      return row(
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.src} alt="Sent photo" className="w-44 rounded-2xl border-4 border-paper" />
      );
    case "voice":
      return row(
        <div className={`max-w-[80%] rounded-2xl px-3 py-2 ${mine ? "rounded-br-sm bg-marigold-soft" : "rounded-tl-sm bg-paper"}`}>
          {m.sender && <p className="mb-1 text-sm font-semibold">🎙️ {m.sender}</p>}
          <audio src={m.src} controls className="h-8 w-52" />
          {m.caption && <p className="mt-1.5 text-[14px] leading-snug text-muted">{tx(m.caption, m.captionEn)}</p>}
        </div>
      );
    case "card": {
      const sos = m.tone === "sos";
      return row(
        <div className={`max-w-[82%] rounded-2xl rounded-tl-sm px-3.5 py-3 ${sos ? "bg-sos text-white" : m.tone === "good" ? "border-2 border-ok/30 bg-paper" : "bg-paper"}`}>
          <p className="font-semibold leading-snug">
            <span className="mr-1 text-xl" aria-hidden>
              {m.icon}
            </span>
            {tx(m.title, m.titleEn)}
          </p>
          {tx(m.body, m.bodyEn) && <p className={`mt-1 text-[15px] ${sos ? "text-white/85" : "text-muted"}`}>{tx(m.body, m.bodyEn)}</p>}
          {sos && (
            <a href="tel:1669" className="mt-3 block rounded-full bg-paper py-2.5 text-center text-lg font-bold text-sos">
              📞 {tx("โทร 1669", "Call 1669")}
            </a>
          )}
          {m.action &&
            (m.done ? (
              <p className="mt-2 text-[15px] text-ok">✓ {tx("เรียบร้อย", "Done")}</p>
            ) : (
              <button onClick={() => onCard(m.action!.id, m.id)} className="mt-3 w-full rounded-full bg-indigo py-2.5 font-semibold text-white">
                {tx(m.action.label, m.action.labelEn)}
              </button>
            ))}
        </div>
      );
    }
    case "confirm-bp":
      return row(
        <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-paper px-3.5 py-3">
          <p>
            {tx("ความดัน", "Blood pressure")} <b className="text-2xl">{m.readingDraft.sys}/{m.readingDraft.dia}</b>
            {m.readingDraft.pulse ? tx(` ชีพจร ${m.readingDraft.pulse}`, `, pulse ${m.readingDraft.pulse}`) : ""} {tx("ใช่ไหมคะ?", ". Is that right?")}
          </p>
          {m.answered ? (
            <p className="mt-2 text-base text-muted">{m.answered === "yes" ? tx("✓ ยืนยันแล้ว", "✓ Confirmed") : tx("✗ ไม่บันทึก", "✗ Not saved")}</p>
          ) : (
            <div className="mt-3 flex gap-2">
              <button onClick={() => onBp(m, true)} className="flex-1 rounded-full bg-indigo py-2.5 font-semibold text-white">
                {tx("ใช่", "Yes")}
              </button>
              <button onClick={() => onBp(m, false)} className="flex-1 rounded-full border-2 border-indigo py-2.5 font-semibold">
                {tx("ไม่ใช่", "No")}
              </button>
            </div>
          )}
        </div>
      );
    case "emergency":
      return (
        <div className="pop-in rounded-2xl bg-sos p-4 text-white" role="alert">
          <p className="mb-1 text-xl font-bold">{tx("โทร 1669 ทันทีค่ะ", "Call 1669 now")}</p>
          <p className="mb-3 text-base text-white/85">{tx("ห่วงใยแจ้งครอบครัวและ อสม. ในพื้นที่แล้ว พร้อมตำแหน่ง", "Your family and the local health volunteer have been told, with your location.")}</p>
          <a href="tel:1669" className="block rounded-full bg-paper py-3 text-center text-xl font-bold text-sos">
            📞 {tx("โทร 1669", "Call 1669")}
          </a>
        </div>
      );
  }
}
