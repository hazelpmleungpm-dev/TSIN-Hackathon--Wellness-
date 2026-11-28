"use client";
// Caregiver side (Ton): calm, glanceable. One status card, a 7-day chart, pill dots,
// and an alert card that answers: what happened, why (the rule), what to do.
import { useState } from "react";
import { actions, apiFetch, currentStatus, useAppState } from "@/lib/store";
import { pillHistory } from "@/lib/rules";
import { SYMPTOM_LABELS } from "@/lib/symptoms";
import type { AdvicePlan, AppState, Status } from "@/lib/types";
import BpChart from "./BpChart";
import Onboarding from "./Onboarding";
import { Disclaimer, fmtDay, fmtTime, LevelBadge, SourceTag, useT } from "./ui";

export default function CaregiverApp() {
  const s = useAppState();
  const [view, setView] = useState<"auto" | "onboarding">("auto");
  if (!s) return <div className="h-full bg-mist" />;
  if (view === "onboarding" || !s.parent.baseline) return <Onboarding onDone={() => setView("auto")} />;
  return <Dashboard s={s} onRedoOnboarding={() => setView("onboarding")} />;
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);

const BORDER: Record<Status["level"], string> = {
  green: "border-transparent",
  yellow: "border-warn",
  red: "border-bad",
  emergency: "border-sos",
};

function plainSentence(status: Status, s: AppState, t: (th: string, en: string) => string) {
  const top = status.hits[0];
  if (status.level === "emergency") return t("แม่แจ้งอาการอันตราย โทร 1669 ก่อน", "Mum reported a red-flag symptom. Call 1669 first.");
  // rising streak of the top number
  const rs = s.readings.filter((r) => r.confirmed).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  let streak = 0;
  for (let i = rs.length - 1; i > 0 && rs[i].sys > rs[i - 1].sys; i--) streak++;
  if (status.level === "red" && top) return t(`ความดันแม่สูงขึ้น ${streak} วันติด และ${top.th}`, `Mum's BP has risen ${streak} days in a row. ${top.en}.`);
  if (status.level === "yellow" && streak >= 3) return t(`ความดันแม่สูงขึ้น ${streak} วันติด`, `Mum's BP has risen ${streak} days in a row`);
  if (top) return t(top.th, top.en);
  return t("ทุกอย่างปกติดี แม่กินยาครบ", "All normal, and mum is taking her pills");
}

function Dashboard({ s, onRedoOnboarding }: { s: AppState; onRedoOnboarding: () => void }) {
  const { t, lang } = useT();
  const status = currentStatus(s);
  const lastCheckin = s.checkins.at(-1);
  const pills = pillHistory(s.checkins, new Date(), 7);
  const p = s.parent;

  // Emergency screen shows until dismissed after the latest red-flag check-in.
  const lastFlag = [...s.checkins].reverse().find((c) => c.symptoms.some((x) => ["chest_pain", "slurred_speech", "one_sided_weakness", "fall", "fainting", "help_button"].includes(x)));
  const showEmergency = status.level === "emergency" && lastFlag && (!s.emergencyDismissedAt || s.emergencyDismissedAt < lastFlag.timestamp);

  return (
    <div className="relative flex h-full flex-col bg-mist">
      <header className="flex items-end justify-between px-5 pb-3 pt-10">
        <div>
          <p className="text-sm text-muted">{t("สวัสดีคุณต้น", "Hi Ton")}</p>
          <h1 className="text-xl font-semibold">{t("ห่วงใย", "Huang Yai")}</h1>
        </div>
        <button onClick={onRedoOnboarding} className="rounded-full border border-line bg-paper px-3 py-1 text-xs text-muted hover:bg-indigo-faint">
          {t("+ เพิ่มผู้ปกครอง", "+ Add parent")}
        </button>
      </header>

      <div className="scroll-thin flex-1 space-y-3 overflow-y-auto px-4 pb-4">
        {/* Status card */}
        <section className={`rounded-3xl border-2 bg-paper p-4 ${BORDER[status.level]}`} aria-live="polite">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-semibold">
              {t(`แม่${p.name}`, `Mum (${p.nameEn})`)}{" "}
              <span className="font-normal text-muted">
                · {p.age} · {t(p.province, p.provinceEn)}
              </span>
            </p>
          </div>
          <LevelBadge level={status.level} size="lg" />
          <p className="mt-3 text-[17px] leading-snug">{plainSentence(status, s, t)}</p>
          {lastCheckin && (
            <p className="mt-2 text-xs text-muted">
              {t("เช็กอินล่าสุด", "Last check-in")} {fmtDay(lastCheckin.timestamp, lang)} {fmtTime(lastCheckin.timestamp, lang)}: “{lastCheckin.transcript}”
            </p>
          )}
        </section>

        {(status.level === "red" || status.level === "yellow") && <AlertCard key={status.level} status={status} s={s} />}

        <section className="rounded-3xl bg-paper p-4">
          <BpChart readings={s.readings} />
        </section>

        <section className="rounded-3xl bg-paper p-4">
          <p className="mb-2 text-sm font-semibold">{t("กินยา 7 วัน", "Pills, 7 days")}</p>
          <ol className="flex justify-between" aria-label={t("กินยา 7 วัน", "Pills taken, last 7 days")}>
            {pills.map((v, i) => {
              const d = daysAgo(6 - i);
              const label = v === true ? t("กินแล้ว", "taken") : v === false ? t("ไม่ได้กิน", "missed") : t("ยังไม่ตอบ", "no answer");
              return (
                <li key={i} className="flex flex-col items-center gap-1 text-[11px] text-muted" title={label}>
                  <span
                    className={`grid size-8 place-items-center rounded-full text-sm font-bold ${
                      v === true ? "bg-ok text-white" : v === false ? "border-2 border-bad text-bad" : "border-2 border-dashed border-line text-muted"
                    }`}
                  >
                    {v === true ? "✓" : v === false ? "✗" : "·"}
                  </span>
                  {d.toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { weekday: "narrow" })}
                  <span className="sr-only">{label}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {p.baseline && (
          <details className="rounded-3xl bg-paper p-4">
            <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm font-semibold">
              {t("ผลตรวจสุขภาพล่าสุด", "Latest check-up")} <LevelBadge level={p.baseline.level} />
            </summary>
            <p className="mt-2 text-sm leading-relaxed">{t(p.baseline.summaryTh, p.baseline.summaryEn)}</p>
          </details>
        )}

        {s.requests.length > 0 && (
          <section className="rounded-3xl bg-indigo-faint p-4 text-sm">
            {s.requests.slice(-3).map((r) => (
              <p key={r.id} className="py-0.5">
                {r.kind === "carer"
                  ? t("✓ ส่ง อสม. ประไพ ไปเยี่ยมแม่แล้ว (ภายใน 2 ชม.)", "✓ Local carer Prapai is on her way (within 2 h)")
                  : r.kind === "teleconsult"
                    ? t("✓ จองปรึกษาแพทย์ออนไลน์ พรุ่งนี้ 10:00", "✓ Teleconsult booked, tomorrow 10:00")
                    : t("✓ โทรหาแม่แล้ว", "✓ Called mum")}{" "}
                <span className="text-muted">{fmtTime(r.timestamp, lang)}</span>
              </p>
            ))}
          </section>
        )}
        <Disclaimer />
      </div>

      {showEmergency && <EmergencyScreen s={s} />}
    </div>
  );
}

function AlertCard({ status, s }: { status: Status; s: AppState }) {
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<AdvicePlan | null>(null);
  const [loading, setLoading] = useState(false);
  const red = status.level === "red";

  async function loadAdvice() {
    setOpen((o) => !o);
    if (plan || loading) return;
    setLoading(true);
    try {
      const res = await apiFetch("/api/advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level: status.level,
          hits: status.hits,
          readings: s.readings,
          checkins: s.checkins,
          parent: { age: s.parent.age, conditions: s.parent.conditions, meds: s.parent.meds, province: s.parent.provinceEn },
        }),
      });
      const out = (await res.json()) as AdvicePlan;
      setPlan(out);
      actions.feed("ai", `AI เขียนแผนคำแนะนำสำหรับคุณต้น`, `AI drafted an advice plan for Ton (${out.source})`);
    } finally {
      setLoading(false);
    }
  }

  function act(kind: "carer" | "teleconsult" | "call") {
    actions.request(kind);
    if (kind === "carer") {
      actions.feed("action", "คุณต้นกด \"ส่งผู้ดูแลในพื้นที่\" → แจ้ง อสม. ประไพ", "Ton tapped \"send local carer\" → carer Prapai notified");
      actions.chat({ from: "bot", kind: "text", text: "คุณต้นส่ง อสม. ประไพ มาเยี่ยมและวัดความดันให้คุณแม่วันนี้นะคะ 💛" });
    } else if (kind === "teleconsult") {
      actions.feed("action", "คุณต้นจองปรึกษาแพทย์ออนไลน์", "Ton booked a teleconsult");
    } else {
      actions.feed("action", "คุณต้นโทรหาแม่", "Ton called mum");
    }
  }

  const symptoms = [...new Set(s.checkins.slice(-2).flatMap((c) => c.symptoms))];

  return (
    <section className={`pop-in rounded-3xl p-4 ${red ? "bg-bad-soft" : "bg-warn-soft"}`}>
      <p className={`mb-1 text-xs font-semibold ${red ? "text-bad" : "text-warn"}`}>{t("เกิดอะไรขึ้น", "What happened")}</p>
      <p className="mb-3 font-semibold leading-snug">
        {red ? t("ความดันแม่สูงเกินเกณฑ์ซ้ำในสัปดาห์นี้", "Mum's BP went over the limit again this week") : t("ความดันแม่เริ่มสูงกว่าเกณฑ์", "Mum's BP is above target")}
        {symptoms.length > 0 && t(` และแม่บอกว่า${symptoms.map((x) => SYMPTOM_LABELS[x].th).join(", ")}`, `, and she mentioned ${symptoms.map((x) => SYMPTOM_LABELS[x].en).join(", ")}`)}
      </p>
      <p className={`mb-1 text-xs font-semibold ${red ? "text-bad" : "text-warn"}`}>{t("ทำไม (กฎที่ตั้งไว้)", "Why (the rule)")}</p>
      <ul className="mb-3 space-y-1 text-sm">
        {status.hits.map((h) => (
          <li key={h.ruleId} className="flex gap-2">
            <span aria-hidden>•</span>
            <span>
              {t(h.th, h.en)} <span className="text-[11px] text-muted">({h.ruleId})</span>
            </span>
          </li>
        ))}
      </ul>
      <p className={`mb-2 text-xs font-semibold ${red ? "text-bad" : "text-warn"}`}>{t("ทำอะไรได้บ้าง", "What to do")}</p>
      <div className="grid grid-cols-3 gap-2 text-center text-[13px] font-semibold leading-tight">
        <a href="tel:0000000000" onClick={() => act("call")} className="rounded-2xl bg-paper px-1 py-3 hover:ring-2 hover:ring-indigo/30">
          <span className="block text-xl" aria-hidden>📞</span>
          {t("โทรหาแม่", "Call mum")}
        </a>
        <button onClick={() => act("carer")} className="rounded-2xl bg-indigo px-1 py-3 text-white hover:bg-indigo/90">
          <span className="block text-xl" aria-hidden>🏡</span>
          {t("ส่งผู้ดูแลในพื้นที่", "Send local carer")}
        </button>
        <button onClick={() => act("teleconsult")} className="rounded-2xl bg-paper px-1 py-3 hover:ring-2 hover:ring-indigo/30">
          <span className="block text-xl" aria-hidden>🩺</span>
          {t("ปรึกษาแพทย์ออนไลน์", "Teleconsult")}
        </button>
      </div>
      <button onClick={loadAdvice} aria-expanded={open} className="mt-3 w-full rounded-full border border-current/20 bg-paper/60 py-2 text-sm font-medium">
        {open ? t("ซ่อนคำแนะนำ ▲", "Hide advice ▲") : t("ดูคำแนะนำ ▼", "See advice ▼")}
      </button>
      {open && (
        <div className="pop-in mt-3 rounded-2xl bg-paper p-3 text-sm">
          {loading && <p className="text-muted">{t("AI กำลังเขียนคำแนะนำ…", "AI is drafting advice…")}</p>}
          {plan && (
            <>
              <p className="mb-2 font-semibold leading-snug">{lang === "th" ? plan.headlineTh : plan.headlineEn}</p>
              <ol className="list-decimal space-y-1.5 pl-5">
                {plan.steps.map((st, i) => (
                  <li key={i}>{lang === "th" ? st.th : st.en}</li>
                ))}
              </ol>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                <SourceTag source={plan.source} />
                {t("คำแนะนำ ไม่ใช่การวินิจฉัย", "Advice, not a diagnosis")}
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function EmergencyScreen({ s }: { s: AppState }) {
  const { t } = useT();
  const hit = currentStatus(s).hits.find((h) => h.level === "emergency");
  return (
    <div className="pop-in absolute inset-0 z-20 flex flex-col bg-sos px-5 pb-6 pt-12 text-white" role="alertdialog" aria-label={t("ฉุกเฉิน", "Emergency")}>
      <p className="text-3xl font-bold">✚ {t("ฉุกเฉิน", "Emergency")}</p>
      <p className="mt-2 text-lg leading-snug">{hit ? t(hit.th, hit.en) : ""}</p>
      <a href="tel:1669" onClick={() => actions.feed("action", "คุณต้นโทร 1669", "Ton called 1669")} className="mt-6 block rounded-3xl bg-paper py-6 text-center text-3xl font-bold text-sos">
        📞 {t("โทร 1669", "Call 1669")}
      </a>
      <div className="mt-4 space-y-2 text-[15px]">
        <a
          href="https://maps.google.com/?q=16.4322,102.8236"
          target="_blank"
          rel="noreferrer"
          className="block rounded-2xl bg-white/12 px-4 py-3 hover:bg-white/20"
        >
          📍 {t("ตำแหน่งแม่: บ้านเลขที่ 12 ต.ในเมือง อ.เมือง จ.ขอนแก่น (ตัวอย่าง)", "Mum's location: 12 Nai Mueang, Khon Kaen (demo)")}
        </a>
        <p className="rounded-2xl bg-white/12 px-4 py-3">🏥 {t("โรงพยาบาลใกล้ที่สุด: รพ.ศูนย์ขอนแก่น · 3.2 กม.", "Nearest hospital: Khon Kaen Hospital · 3.2 km")}</p>
        <p className="rounded-2xl bg-white/12 px-4 py-3">🏡 {t("แจ้ง อสม. ประไพ แล้ว กำลังไปบ้านแม่", "Local carer Prapai alerted and on her way")}</p>
        <button
          onClick={() => {
            actions.feed("action", "แชร์สรุปข้อมูลสุขภาพ 1 หน้าให้โรงพยาบาล", "Shared the one-page medical summary with the hospital");
            alert(
              t(
                `สรุปข้อมูลสุขภาพ: แม่${s.parent.name} อายุ ${s.parent.age} ความดันสูง ยา: ${s.parent.meds.map((m) => m.name).join(", ")} ความดันล่าสุด ${s.readings.at(-1)?.sys}/${s.readings.at(-1)?.dia}`,
                `Medical summary: ${s.parent.nameEn}, ${s.parent.age}, hypertension. Meds: ${s.parent.meds.map((m) => m.name).join(", ")}. Latest BP ${s.readings.at(-1)?.sys}/${s.readings.at(-1)?.dia}`
              )
            );
          }}
          className="w-full rounded-2xl bg-white/12 px-4 py-3 text-left hover:bg-white/20"
        >
          📄 {t("แชร์สรุปข้อมูลสุขภาพให้โรงพยาบาล", "Share medical summary with hospital")}
        </button>
      </div>
      <button onClick={() => actions.dismissEmergency()} className="mt-auto pt-4 text-sm text-white/70 underline">
        {t("ปิดหน้านี้ (จัดการแล้ว)", "Close (handled)")}
      </button>
    </div>
  );
}
