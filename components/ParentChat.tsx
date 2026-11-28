"use client";
// Parent side: a LINE-style chat. Almost no UI: big buttons, voice first,
// numbers read back to confirm, encouragement only (worrying news goes to the family).
import { useEffect, useRef, useState } from "react";
import { actions, apiFetch, getState, recordCheckin, recordReading, useAppState } from "@/lib/store";
import { hasRedFlag, matchMood, matchSymptoms, matchTookMeds, SYMPTOM_LABELS } from "@/lib/symptoms";
import { pillHistory } from "@/lib/rules";
import type { ChatMessage, CheckinResult, QuickReply, ReadBpResult } from "@/lib/types";
import { fmtTime, toDataUrl } from "./ui";

const DEMO_PHOTOS = [
  { id: "bp-high", src: "/demo/bp-high.jpg", label: "165/100" },
  { id: "bp-normal", src: "/demo/bp-normal.jpg", label: "128/82" },
  { id: "bp-very-high", src: "/demo/bp-very-high.jpg", label: "182/112" },
];
const DEMO_VOICE = { id: "voice-dizzy", src: "/demo/voice-dizzy.m4a" };

const MOOD_CHIPS: QuickReply[] = [
  { label: "😊 ดี", value: "สบายดีจ้ะ" },
  { label: "😐 พอใช้", value: "พอใช้จ้ะ" },
  { label: "😟 ไม่ดี", value: "ไม่ค่อยสบายจ้ะ" },
];
const SYMPTOM_CHIPS: QuickReply[] = [
  { label: "เวียนหัว", value: "เวียนหัว" },
  { label: "ปวดหัว", value: "ปวดหัว" },
  { label: "นอนไม่หลับ", value: "นอนไม่ค่อยหลับ" },
  { label: "เจ็บหน้าอก", value: "เจ็บหน้าอก" },
  { label: "ไม่มีอาการ", value: "ไม่มีอาการจ้ะ" },
];
const MEDS_CHIPS: QuickReply[] = [
  { label: "💊 กินแล้ว", value: "กินยาแล้วจ้ะ" },
  { label: "ยังไม่ได้กิน", value: "ยังไม่ได้กินยาจ้ะ" },
];

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F300}-\u{1FAFF}]/gu, ""));
  u.lang = "th-TH";
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

const bot = (text: string, quick?: QuickReply[]) => actions.chat({ from: "bot", kind: "text", text, quick });

export default function ParentChat() {
  const s = useAppState();
  const [busy, setBusy] = useState<string | null>(null);
  const [sheet, setSheet] = useState<null | "photo" | "voice">(null);
  const [menuOpen, setMenuOpen] = useState(true);
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const chatLen = s?.chat.length ?? 0;
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [chatLen, busy]);

  if (!s) return <div className="h-full bg-chat" />;

  // ---------- flows ----------

  function emergency(trigger: string, reason: { th: string; en: string }) {
    actions.chat({ from: "bot", kind: "emergency" });
    actions.feed("rule", `ฉุกเฉิน: ${reason.th} → แจ้งลูกและผู้ดูแลในพื้นที่ พร้อมตำแหน่ง`, `EMERGENCY: ${reason.en} → family + local carer alerted with location`);
    actions.feed("action", "ไม่มีการแชทกับ AI ในภาวะฉุกเฉิน แสดงปุ่มโทร 1669 ก่อน", "No AI chat in an emergency; 1669 shown first");
    speak("โทรหนึ่งหกหกเก้าทันทีค่ะ ห่วงใยแจ้งคุณต้นแล้วค่ะ");
    void trigger;
  }

  function nextQuestion() {
    const st = getState();
    const today = new Date().toDateString();
    const todaysCheckins = st.checkins.filter((c) => new Date(c.timestamp).toDateString() === today);
    const medsAnswered = todaysCheckins.some((c) => c.tookMeds != null);
    const readingToday = st.readings.some((r) => r.confirmed && new Date(r.timestamp).toDateString() === today);
    if (!medsAnswered) return bot("กินยาเช้าแล้วหรือยังคะ? 💊", MEDS_CHIPS);
    if (!readingToday) return bot("วัดความดันแล้วถ่ายรูปหน้าจอเครื่องวัดส่งมาได้เลยค่ะ 📷 กดปุ่ม \"ส่งรูปความดัน\" ด้านล่างนะคะ");
    bot("วันนี้ครบแล้วค่ะ เก่งมากเลยค่ะคุณแม่ 🌼 ดื่มน้ำเยอะๆ นะคะ");
  }

  async function handleCheckin(transcript: string, result?: CheckinResult) {
    const symptoms = result?.symptoms ?? matchSymptoms(transcript);
    const tookMeds = result?.tookMeds ?? matchTookMeds(transcript);
    const mood = result?.mood ?? matchMood(transcript, symptoms);
    recordCheckin({ transcript, symptoms, tookMeds: tookMeds ?? undefined, mood: mood ?? undefined });

    if (hasRedFlag(symptoms)) {
      const red = symptoms.filter((x) => hasRedFlag([x]));
      return emergency(transcript, {
        th: red.map((r) => SYMPTOM_LABELS[r].th).join(", "),
        en: red.map((r) => SYMPTOM_LABELS[r].en).join(", "),
      });
    }

    const isMoodOnly = /^(สบายดีจ้ะ|พอใช้จ้ะ|ไม่ค่อยสบายจ้ะ)$/.test(transcript);
    if (isMoodOnly && mood !== "good") return bot("มีอาการอะไรไหมคะ? กดเลือก หรือกดไมค์เล่าให้ฟังได้เลยค่ะ 🎤", SYMPTOM_CHIPS);
    if (symptoms.length > 0) {
      bot(`ขอบคุณที่เล่าให้ฟังนะคะ (${symptoms.map((x) => SYMPTOM_LABELS[x].th).join(", ")}) ห่วงใยบอกคุณต้นให้แล้วค่ะ 💛 พักผ่อนเยอะๆ นะคะ`);
    } else if (mood === "good") {
      bot("ดีใจด้วยค่ะ 🌼");
    }
    if (tookMeds === false) {
      actions.chat({ from: "bot", kind: "pill-reminder" });
      return;
    }
    if (tookMeds === true) praisePills();
    nextQuestion();
  }

  function praisePills() {
    const days = pillHistory(getState().checkins, new Date(), 7);
    let streak = 0;
    for (let i = days.length - 1; i >= 0 && days[i] === true; i--) streak++;
    bot(streak >= 2 ? `เก่งมากค่ะ กินยาครบ ${streak} วันติดแล้ว 👏` : "เก่งมากค่ะ 👏 กินยาครบแล้ว");
  }

  async function sendText(value: string) {
    const v = value.trim();
    if (!v) return;
    actions.chat({ from: "parent", kind: "text", text: v });
    actions.feed("parent", `แม่ส่งข้อความ: "${v}"`, `Mum wrote: "${v}"`);

    // typed BP like "150/90" -> manual reading (already confirmed by typing it)
    const bp = v.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    if (bp) {
      const sys = Number(bp[1]);
      const dia = Number(bp[2]);
      recordReading({ timestamp: new Date().toISOString(), sys, dia, source: "manual", confirmed: true });
      bot(`บันทึกความดัน ${sys}/${dia} แล้วค่ะ ขอบคุณค่ะคุณแม่ 🌼`);
      return nextQuestion();
    }

    // quick-reply chips are matched locally (instant); free text goes to the AI
    const isChip = [...MOOD_CHIPS, ...SYMPTOM_CHIPS, ...MEDS_CHIPS].some((c) => c.value === v);
    if (isChip) return handleCheckin(v);

    setBusy("กำลังอ่านข้อความ…");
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
    actions.feed("parent", "แม่ส่งข้อความเสียง", "Mum sent a voice note");
    setBusy("กำลังฟังข้อความเสียง…");
    try {
      const form = new FormData();
      form.append("audio", blob, demoId ? `${demoId}.m4a` : "voice.webm");
      if (demoId) form.append("demoId", demoId);
      const res = await apiFetch("/api/checkin", { method: "POST", body: form });
      if (!res.ok) throw new Error("no transcript");
      const out = (await res.json()) as CheckinResult;
      actions.feed("ai", `AI ถอดเสียง: "${out.transcript}"`, `AI transcribed (Thai): "${out.transcript}" (${out.source})`);
      actions.feed("ai", `AI สรุป: อาการ [${out.symptoms.join(", ")}], กินยา: ${out.tookMeds ?? "-"}`, `AI extracted: symptoms [${out.symptoms.join(", ") || "none"}], took meds: ${out.tookMeds ?? "n/a"}`);
      bot(`ห่วงใยได้ยินว่า: "${out.transcript}"`);
      await handleCheckin(out.transcript, out);
    } catch {
      bot("ขอโทษค่ะ ฟังไม่ชัด ลองพิมพ์หรือกดปุ่มแทนได้นะคะ", MOOD_CHIPS);
    } finally {
      setBusy(null);
    }
  }

  async function sendPhoto(src: string, file?: File, demoId?: string) {
    setSheet(null);
    actions.chat({ from: "parent", kind: "image", src });
    actions.feed("parent", "แม่ส่งรูปเครื่องวัดความดัน", "Mum sent a photo of her BP monitor");
    setBusy("กำลังอ่านตัวเลขจากรูป…");
    try {
      const image = await toDataUrl(file ?? src);
      const res = await apiFetch("/api/read-bp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, demoId }),
      });
      if (!res.ok) throw new Error("unreadable");
      const out = (await res.json()) as ReadBpResult;
      actions.feed("ai", `AI อ่านรูป: ${out.sys}/${out.dia} ชีพจร ${out.pulse ?? "-"}`, `AI read photo: ${out.sys}/${out.dia}, pulse ${out.pulse ?? "n/a"} (${out.source})`);
      actions.chat({
        from: "bot",
        kind: "confirm-bp",
        readingDraft: { timestamp: new Date().toISOString(), sys: out.sys, dia: out.dia, pulse: out.pulse ?? undefined, source: "photo" },
      });
      speak(`ความดัน ${out.sys} ทับ ${out.dia} ใช่ไหมคะ`);
    } catch {
      bot("ขอโทษค่ะ อ่านตัวเลขไม่ชัด พิมพ์ตัวเลขมาได้เลยค่ะ เช่น 150/90");
    } finally {
      setBusy(null);
    }
  }

  function answerBp(m: Extract<ChatMessage, { kind: "confirm-bp" }>, yes: boolean) {
    actions.updateChat(m.id, { answered: yes ? "yes" : "no" });
    actions.chat({ from: "parent", kind: "text", text: yes ? "ใช่" : "ไม่ใช่" });
    if (yes) {
      actions.feed("parent", `แม่ยืนยันค่า ${m.readingDraft.sys}/${m.readingDraft.dia} ถูกต้อง`, `Mum confirmed ${m.readingDraft.sys}/${m.readingDraft.dia}`);
      recordReading({ ...m.readingDraft, timestamp: new Date().toISOString(), confirmed: true });
      bot("บันทึกแล้วค่ะ ขอบคุณค่ะคุณแม่ 🌼");
      nextQuestion();
    } else {
      actions.feed("parent", "แม่บอกว่าค่าที่อ่านไม่ถูก → ไม่บันทึก", "Mum said the reading was wrong → not saved");
      bot("ขอโทษค่ะ พิมพ์ตัวเลขที่ถูกต้องมาได้เลยค่ะ เช่น 150/90");
    }
  }

  function tookPills(msgId?: string) {
    if (msgId) actions.updateChat(msgId, { done: true });
    actions.chat({ from: "parent", kind: "text", text: "💊 กินยาแล้ว" });
    actions.feed("parent", "แม่กด \"กินยาแล้ว\"", "Mum tapped \"took my pills\"");
    recordCheckin({ transcript: "กินยาแล้ว", symptoms: [], tookMeds: true });
    praisePills();
    nextQuestion();
  }

  function helpPressed() {
    actions.chat({ from: "parent", kind: "text", text: "🆘 ขอความช่วยเหลือ" });
    actions.feed("parent", "แม่กดปุ่มขอความช่วยเหลือ", "Mum pressed the HELP button");
    recordCheckin({ transcript: "กดปุ่มขอความช่วยเหลือ", symptoms: ["help_button"] });
    emergency("help", { th: "กดปุ่มขอความช่วยเหลือ", en: "help button pressed" });
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        void sendVoice(blob, URL.createObjectURL(blob));
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
    } catch {
      bot("เปิดไมโครโฟนไม่ได้ค่ะ ลองใช้คลิปเสียงตัวอย่าง หรือพิมพ์แทนได้นะคะ");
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
    <div className="relative flex h-full flex-col bg-chat font-looped text-[18px] leading-snug text-[#1d2440]">
      <header className="flex items-center gap-3 bg-indigo px-4 pb-3 pt-9 text-white">
        <span className="grid size-10 place-items-center rounded-full bg-marigold text-xl" aria-hidden>
          🌼
        </span>
        <div className="min-w-0">
          <p className="font-semibold leading-tight">ห่วงใย</p>
          <p className="text-sm text-white/75">ผู้ช่วยดูแลสุขภาพของคุณแม่</p>
        </div>
      </header>

      <div ref={listRef} className="scroll-thin flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite">
        {s.chat.map((m) => (
          <Bubble key={m.id} m={m} lang={s.lang} onBp={answerBp} onPills={tookPills} />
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
              onClick={() => sendText(c.value)}
              className="shrink-0 rounded-full border-2 border-indigo bg-paper px-4 py-2 font-medium text-indigo active:scale-95"
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <form
        className="flex items-center gap-2 border-t border-line bg-paper px-2 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          void sendText(text);
          setText("");
        }}
      >
        <button type="button" onClick={() => setMenuOpen((o) => !o)} className="grid size-11 place-items-center rounded-full text-2xl text-indigo hover:bg-indigo-faint" aria-label="เมนู / menu">
          {menuOpen ? "⌄" : "☰"}
        </button>
        <button type="button" onClick={() => setSheet("photo")} className="grid size-11 place-items-center rounded-full text-2xl hover:bg-indigo-faint" aria-label="ส่งรูป / send photo">
          📷
        </button>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="พิมพ์ข้อความ…"
          className="min-w-0 flex-1 rounded-full bg-indigo-faint px-4 py-2 text-[17px] outline-none focus:ring-2 focus:ring-marigold"
        />
        {text ? (
          <button type="submit" className="grid size-11 place-items-center rounded-full bg-indigo text-white" aria-label="ส่ง / send">
            ➤
          </button>
        ) : (
          <button type="button" onClick={() => setSheet("voice")} className="grid size-11 place-items-center rounded-full bg-marigold text-2xl" aria-label="ข้อความเสียง / voice">
            🎤
          </button>
        )}
      </form>

      {menuOpen && (
        <nav className="grid grid-cols-2 gap-2 bg-indigo-faint p-2" aria-label="เมนูหลัก">
          <Tile onClick={() => bot("เช้านี้รู้สึกอย่างไรบ้างคะ?", MOOD_CHIPS)} icon="🙂" label="สบายดี / ไม่สบาย" />
          <Tile onClick={() => setSheet("photo")} icon="📷" label="ส่งรูปความดัน" />
          <Tile onClick={() => tookPills()} icon="💊" label="กินยาแล้ว" />
          <Tile onClick={helpPressed} icon="🆘" label="ขอความช่วยเหลือ" danger />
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
                <p className="mb-3 font-semibold">ส่งรูปหน้าจอเครื่องวัดความดัน</p>
                <div className="mb-3 grid grid-cols-3 gap-2">
                  {DEMO_PHOTOS.map((p) => (
                    <button key={p.id} onClick={() => sendPhoto(p.src, undefined, p.id)} className="overflow-hidden rounded-xl border-2 border-line hover:border-marigold">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.src} alt={`รูปตัวอย่าง ${p.label}`} className="aspect-square w-full object-cover" />
                      <span className="block py-1 text-sm text-muted">{p.label}</span>
                    </button>
                  ))}
                </div>
                <button onClick={() => fileRef.current?.click()} className="w-full rounded-full border-2 border-indigo py-3 font-medium">
                  เลือกรูปจากเครื่อง
                </button>
              </>
            ) : (
              <>
                <p className="mb-3 font-semibold">ส่งข้อความเสียง</p>
                {recording ? (
                  <button onClick={stopRecording} className="mb-3 w-full rounded-full bg-bad py-4 text-lg font-semibold text-white">
                    ⏹ หยุดและส่ง
                  </button>
                ) : (
                  <button onClick={startRecording} className="mb-3 w-full rounded-full bg-marigold py-4 text-lg font-semibold">
                    🎤 กดเพื่อพูด
                  </button>
                )}
                <button onClick={sendDemoVoice} disabled={recording} className="w-full rounded-full border-2 border-indigo py-3 font-medium disabled:opacity-40">
                  ▶ ใช้คลิปเสียงตัวอย่าง (&quot;เวียนหัว…&quot;)
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({ icon, label, onClick, danger }: { icon: string; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex min-h-16 items-center gap-2 rounded-2xl px-3 py-3 text-left font-semibold active:scale-[0.97] ${
        danger ? "bg-bad text-white" : "bg-paper text-indigo"
      }`}
    >
      <span className="text-2xl" aria-hidden>
        {icon}
      </span>
      <span className="leading-tight">{label}</span>
    </button>
  );
}

function Bubble({
  m,
  lang,
  onBp,
  onPills,
}: {
  m: ChatMessage;
  lang: "th" | "en";
  onBp: (m: Extract<ChatMessage, { kind: "confirm-bp" }>, yes: boolean) => void;
  onPills: (id: string) => void;
}) {
  const mine = m.from === "parent";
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
    case "text":
      return row(
        <div className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 ${mine ? "rounded-br-sm bg-marigold-soft" : "rounded-tl-sm bg-paper"}`}>
          {m.text}
          {!mine && (
            <button onClick={() => speak(m.text)} className="ml-1 align-middle text-sm opacity-60 hover:opacity-100" aria-label="ฟังเสียง / read aloud">
              🔊
            </button>
          )}
        </div>
      );
    case "image":
      return row(
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.src} alt="รูปที่ส่ง" className="w-44 rounded-2xl border-4 border-paper" />
      );
    case "voice":
      return row(
        <div className="flex items-center gap-2 rounded-2xl rounded-br-sm bg-marigold-soft px-3 py-2">
          <span aria-hidden>🎤</span>
          <audio src={m.src} controls className="h-8 w-40" />
        </div>
      );
    case "confirm-bp":
      return row(
        <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-paper px-3.5 py-3">
          <p>
            ความดัน <b className="text-2xl">{m.readingDraft.sys}/{m.readingDraft.dia}</b>
            {m.readingDraft.pulse ? ` ชีพจร ${m.readingDraft.pulse}` : ""} ใช่ไหมคะ?
          </p>
          {m.answered ? (
            <p className="mt-2 text-base text-muted">{m.answered === "yes" ? "✓ ยืนยันแล้ว" : "✗ ไม่บันทึก"}</p>
          ) : (
            <div className="mt-3 flex gap-2">
              <button onClick={() => onBp(m, true)} className="flex-1 rounded-full bg-indigo py-2.5 font-semibold text-white">
                ใช่
              </button>
              <button onClick={() => onBp(m, false)} className="flex-1 rounded-full border-2 border-indigo py-2.5 font-semibold">
                ไม่ใช่
              </button>
            </div>
          )}
        </div>
      );
    case "pill-reminder":
      return row(
        <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-paper px-3.5 py-3">
          <p className="mb-2">อย่าลืมกินยาหลังอาหารเช้านะคะ</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/demo/pill-packet.svg" alt="แผงยาความดัน" className="mb-3 w-40 rounded-lg" />
          {m.done ? (
            <p className="text-base text-ok">✓ กินแล้ว</p>
          ) : (
            <button onClick={() => onPills(m.id)} className="w-full rounded-full bg-indigo py-2.5 font-semibold text-white">
              💊 กินแล้ว
            </button>
          )}
        </div>
      );
    case "emergency":
      return (
        <div className="pop-in rounded-2xl bg-sos p-4 text-white" role="alert">
          <p className="mb-1 text-xl font-bold">โทร 1669 ทันทีค่ะ</p>
          <p className="mb-3 text-base text-white/85">ห่วงใยแจ้งคุณต้นและ อสม. ในพื้นที่แล้ว พร้อมตำแหน่งของคุณแม่</p>
          <a href="tel:1669" className="block rounded-full bg-paper py-3 text-center text-xl font-bold text-sos">
            📞 โทร 1669
          </a>
        </div>
      );
  }
}
