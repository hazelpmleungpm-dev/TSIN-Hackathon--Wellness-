"use client";
// Payer side (the son or daughter in the city): calm, glanceable, and every
// button changes something on the parent's phone.
import { useEffect, useRef, useState } from "react";
import { actions, apiFetch, currentStatus, useAppState } from "@/lib/store";
import { pillHistory } from "@/lib/rules";
import { RED_FLAGS } from "@/lib/symptoms";
import { SCENARIOS, type ShopItem } from "@/lib/scenarios";
import { askCheck, buy, callParent, sendLove } from "@/lib/flows";
import { conditionById } from "@/lib/conditions";
import type { AdvicePlan, AppState, PayerNotice, Status } from "@/lib/types";
import BpChart, { PainChart } from "./BpChart";
import Onboarding from "./Onboarding";
import { Disclaimer, fmtTime, LevelBadge, SourceTag, useT } from "./ui";

export default function CaregiverApp() {
  const s = useAppState();
  if (!s) return <div className="h-full bg-mist" />;
  if (s.scenario === "bp" && !s.parent.carePlan?.approvedAt) return <Onboarding />;
  return <Dashboard s={s} />;
}

const BORDER: Record<Status["level"], string> = {
  green: "border-transparent",
  yellow: "border-warn",
  red: "border-bad",
  emergency: "border-sos",
};
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);

function plainSentence(status: Status, s: AppState, t: (th: string, en: string) => string) {
  const p = s.parent;
  const top = status.hits[0];
  if (status.level === "emergency") return t(`${p.titleTh}ต้องการความช่วยเหลือด่วน`, `${p.title} needs urgent help`);
  if (top) return t(top.th, top.en);
  if (s.scenario === "knee") return t("พ่อเคลื่อนไหวดีขึ้น ความเสี่ยงหกล้มลดลง", "Dad is moving better and his fall risk is down");
  return t("ความดันอยู่ในเป้าหมาย กินยาครบ", "BP on target and pills taken");
}

function Dashboard({ s }: { s: AppState }) {
  const { t, lang } = useT();
  const status = currentStatus(s);
  const sc = SCENARIOS[s.scenario];
  const p = s.parent;
  const lastCheckin = s.checkins.at(-1);
  const lastFlag = [...s.checkins].reverse().find((c) => c.symptoms.some((x) => RED_FLAGS.includes(x)));
  const showEmergency = status.level === "emergency" && lastFlag && (!s.emergencyDismissedAt || s.emergencyDismissedAt < lastFlag.timestamp);
  const has = (sku: string) => s.orders.some((o) => o.sku === sku);
  // jump to the top when a new LINE notification arrives, so the audience sees it
  const scrollRef = useRef<HTMLDivElement>(null);
  const noticeCount = s.notices.length;
  useEffect(() => {
    if (noticeCount) scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [noticeCount]);

  return (
    <div className="relative flex h-full flex-col bg-mist">
      <header className="flex items-end justify-between px-5 pb-2 pt-10">
        <div>
          <p className="text-sm text-muted">{t(`สวัสดีคุณ${s.payer.nameTh}`, `Hi ${s.payer.name}`)}</p>
          <h1 className="text-xl font-semibold">{t("ห่วงใย", "Huang Yai")}</h1>
        </div>
        <span className="rounded-full bg-ok-soft px-2.5 py-1 text-[11px] font-semibold text-ok">LINE OA</span>
      </header>

      <div ref={scrollRef} className="scroll-thin flex-1 space-y-3 overflow-y-auto px-4 pb-4">
        <section className={`rounded-3xl border-2 bg-paper p-4 ${BORDER[status.level]}`} aria-live="polite">
          <p className="mb-3 font-semibold">
            {t(`${p.titleTh}${p.nameTh}`, `${p.title} (${p.name})`)}{" "}
            <span className="font-normal text-muted">
              · {p.age} · {t(p.provinceTh, p.province)}
            </span>
          </p>
          {p.conditions.length > 0 && (
            <ul className="-mt-1 mb-3 flex flex-wrap gap-1">
              {p.conditions.map((id) => {
                const cond = conditionById(id);
                return (
                  <li key={id} className="rounded-full bg-indigo-faint px-2 py-0.5 text-[11px] text-indigo">
                    {cond ? t(cond.labelTh, cond.label) : id}
                  </li>
                );
              })}
            </ul>
          )}
          <LevelBadge level={status.level} size="lg" />
          <p className="mt-3 text-[16px] leading-snug">{plainSentence(status, s, t)}</p>
          {lastCheckin && (
            <p className="mt-2 text-xs text-muted">
              {t("ล่าสุด", "Last update")} {fmtTime(lastCheckin.timestamp, lang)}: “{t(lastCheckin.transcript, lastCheckin.transcriptEn ?? lastCheckin.transcript)}”
            </p>
          )}
        </section>

        <div className="grid grid-cols-3 gap-2 text-center text-[12px] font-semibold leading-tight">
          <QuickBtn icon="📞" label={t(`โทรหา${p.titleTh}`, `Call ${p.title}`)} onClick={callParent} />
          <QuickBtn icon="💛" label={t("ส่งกำลังใจ", "Send love")} onClick={sendLove} />
          <QuickBtn icon={sc.id === "bp" ? "🩺" : "🦵"} label={sc.id === "bp" ? t("ขอให้วัดความดัน", "Ask for BP check") : t("ถามเรื่องเข่า", "Ask about knee")} onClick={askCheck} />
        </div>

        <Notices notices={s.notices} />

        {sc.id === "bp" && (status.level === "red" || status.level === "yellow") && <AlertCard key={status.level} status={status} s={s} />}

        {sc.id === "bp" ? (
          <>
            <section className="rounded-3xl bg-paper p-4">
              <BpChart readings={s.readings} target={p.carePlan ? { sys: p.carePlan.targetSys, dia: p.carePlan.targetDia } : undefined} />
              <Retention s={s} />
            </section>
            <Shop title={t("แนะนำสำหรับแม่", "Recommended for Mum")} items={sc.shop.filter((i) => ["meals-lowsalt", "heart-pack"].includes(i.sku))} s={s} />
            <PillDots s={s} />
            {p.carePlan && (
              <details className="rounded-3xl bg-paper p-4">
                <summary className="cursor-pointer text-sm font-semibold">{t("แผนดูแล 90 วัน", "90-day care plan")} ✓</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {p.carePlan.steps.map((st, i) => (
                    <li key={i}>{t(st.th, st.en)}</li>
                  ))}
                </ol>
              </details>
            )}
          </>
        ) : (
          <>
            <ScoreCard s={s} />
            <Shop
              title={t("ชุดฟื้นฟูสำหรับพ่อ", "Dad's recovery bundle")}
              items={sc.shop.filter((i) => ["physio-plan", "joint-pack"].includes(i.sku) || (s.flags.homeAudit && ["quad-cane", "bath-safety"].includes(i.sku)))}
              s={s}
              locked={s.assessments.length === 0 ? t("รอผลประเมินจากพยาบาลก่อน", "Unlocks after the nurse's mobility check") : undefined}
            />
            {s.flags.clipUploaded && (
              <section className="pop-in rounded-3xl bg-paper p-4">
                <p className="mb-2 text-sm font-semibold">🎬 {t("คลิปจากนักกายภาพนก", "Clip from Physio Nok")}</p>
                <div className="grid aspect-video place-items-center rounded-2xl bg-indigo-faint text-center">
                  <div>
                    <p className="text-4xl" aria-hidden>
                      🦵▶
                    </p>
                    <p className="mt-1 text-sm text-muted">{t("งอเข่า 95° → 110° ท่าถูกต้อง", "Knee bend 95° → 110°, good form")}</p>
                  </div>
                </div>
              </section>
            )}
            {s.flags.caneFitted && (
              <section className="pop-in rounded-3xl bg-ok-soft p-4 text-sm">
                <p className="font-semibold text-ok">📸 {t("รูปยืนยัน: พ่อใช้ไม้เท้าใหม่ และติดราวจับแล้ว", "Photo: Dad with his new cane; grab bars installed")}</p>
              </section>
            )}
            <section className="rounded-3xl bg-paper p-4">
              <PainChart checkins={s.checkins} />
            </section>
            {has("physio-plan") && <ExerciseDots s={s} />}
          </>
        )}
        <Disclaimer />
      </div>

      {showEmergency && <EmergencyScreen s={s} />}
    </div>
  );
}

function QuickBtn({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="rounded-2xl bg-paper px-1 py-2.5 hover:ring-2 hover:ring-indigo/25 active:scale-[0.97]">
      <span className="block text-lg" aria-hidden>
        {icon}
      </span>
      {label}
    </button>
  );
}

const TONE: Record<PayerNotice["tone"], string> = {
  good: "border-l-ok",
  warn: "border-l-warn",
  bad: "border-l-bad",
  info: "border-l-indigo/40",
};

function Notices({ notices }: { notices: PayerNotice[] }) {
  const { t, lang } = useT();
  if (notices.length === 0) return null;
  return (
    <section className="rounded-3xl bg-paper p-3">
      <p className="mb-1.5 px-1 text-xs font-semibold text-muted">{t("แจ้งเตือนใน LINE", "LINE notifications")}</p>
      <ul className="space-y-1.5">
        {[...notices]
          .reverse()
          .slice(0, 4)
          .map((n, i) => (
            <li key={n.id} className={`flex gap-2 rounded-xl border-l-4 bg-indigo-faint px-2.5 py-2 text-[13px] leading-snug ${TONE[n.tone]} ${i === 0 ? "pop-in" : ""}`}>
              <span aria-hidden>{n.icon}</span>
              <span className="flex-1">{t(n.th, n.en)}</span>
              <span className="text-[11px] text-muted">{fmtTime(n.timestamp, lang)}</span>
            </li>
          ))}
      </ul>
    </section>
  );
}

function Shop({ title, items, s, locked }: { title: string; items: ShopItem[]; s: AppState; locked?: string }) {
  const { t } = useT();
  return (
    <section className="rounded-3xl bg-paper p-4">
      <p className="mb-2 text-sm font-semibold">{title}</p>
      {locked ? (
        <p className="rounded-xl border border-dashed border-line p-3 text-sm text-muted">{locked}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => {
            const owned = s.orders.some((o) => o.sku === i.sku);
            return (
              <li key={i.sku} className="pop-in flex items-center gap-3 rounded-2xl bg-indigo-faint p-2.5">
                <span className="text-2xl" aria-hidden>
                  {i.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold leading-tight">{t(i.titleTh, i.title)}</p>
                  <p className="text-[12px] leading-snug text-muted">{t(i.blurbTh, i.blurb)}</p>
                </div>
                {owned ? (
                  <span className="shrink-0 rounded-full bg-ok-soft px-2.5 py-1 text-[12px] font-semibold text-ok">✓ {t("ใช้งาน", "Active")}</span>
                ) : (
                  <button onClick={() => buy(i.sku)} className="shrink-0 rounded-xl bg-indigo px-2.5 py-1.5 text-center text-white hover:bg-indigo/90">
                    <span className="block text-[13px] font-semibold">฿{i.price.toLocaleString()}</span>
                    <span className="block text-[10px] text-white/75">PromptPay</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Retention({ s }: { s: AppState }) {
  const { t } = useT();
  const base = s.parent.baseline?.values.sys;
  const week = s.readings.filter((r) => r.confirmed).slice(-7);
  if (!base || week.length === 0) return null;
  const avg = Math.round(week.reduce((a, r) => a + r.sys, 0) / week.length);
  const drop = base - avg;
  if (drop <= 0) return null;
  return (
    <p className="mt-2 rounded-xl bg-ok-soft px-3 py-2 text-[13px] text-ok">
      {t(`ความดันแม่ลดลง ${drop} จุดตั้งแต่ตรวจ (${base} → เฉลี่ย ${avg})`, `Mum's BP is down ${drop} points since her check-up (${base} → ${avg} avg)`)}
    </p>
  );
}

function PillDots({ s }: { s: AppState }) {
  const { t, lang } = useT();
  const pills = pillHistory(s.checkins, new Date(), 7);
  return (
    <section className="rounded-3xl bg-paper p-4">
      <p className="mb-2 text-sm font-semibold">{t("กินยา 7 วัน (จากกล่องยา)", "Pills, 7 days (from the pillbox)")}</p>
      <Dots values={pills} lang={lang} labels={[t("กินแล้ว", "taken"), t("ไม่ได้กิน", "missed"), t("ยังไม่มีข้อมูล", "no data")]} />
    </section>
  );
}

function ExerciseDots({ s }: { s: AppState }) {
  const { t, lang } = useT();
  const vals = Array.from({ length: 7 }, (_, i) => {
    const key = daysAgo(6 - i).toDateString();
    return s.checkins.some((c) => c.exercise && new Date(c.timestamp).toDateString() === key) ? true : null;
  });
  return (
    <section className="rounded-3xl bg-paper p-4">
      <p className="mb-2 text-sm font-semibold">{t("ยืดเหยียด 7 วัน", "Stretches, 7 days")}</p>
      <Dots values={vals} lang={lang} labels={[t("ทำแล้ว", "done"), "", t("ยังไม่ทำ", "not yet")]} />
    </section>
  );
}

function Dots({ values, lang, labels }: { values: (boolean | null)[]; lang: "th" | "en"; labels: [string, string, string] }) {
  return (
    <ol className="flex justify-between">
      {values.map((v, i) => {
        const label = v === true ? labels[0] : v === false ? labels[1] : labels[2];
        return (
          <li key={i} className="flex flex-col items-center gap-1 text-[11px] text-muted" title={label}>
            <span
              className={`grid size-8 place-items-center rounded-full text-sm font-bold ${
                v === true ? "bg-ok text-white" : v === false ? "border-2 border-bad text-bad" : "border-2 border-dashed border-line text-muted"
              }`}
            >
              {v === true ? "✓" : v === false ? "✗" : "·"}
            </span>
            {daysAgo(6 - i).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { weekday: "narrow" })}
            <span className="sr-only">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function ScoreCard({ s }: { s: AppState }) {
  const { t } = useT();
  const list = s.assessments;
  const a = list.at(-1);
  const first = list[0];
  if (!a) {
    return (
      <section className="rounded-3xl border border-dashed border-line bg-paper/60 p-4 text-sm text-muted">
        📋 {t("การ์ดประเมินการเคลื่อนไหว: รอพยาบาลจันทร์ไปเยี่ยมบ้าน", "Mobility ScoreCard: waiting for Nurse Jan's home visit")}
      </section>
    );
  }
  const risk = a.tugSeconds >= 13.5 ? { th: "สูง", en: "High", cls: "text-bad" } : { th: "ลดลง", en: "Lower", cls: "text-ok" };
  const cell = (label: string, value: string, sub?: string, cls = "") => (
    <div className="rounded-2xl bg-indigo-faint p-2.5">
      <p className="text-[11px] text-muted">{label}</p>
      <p className={`text-xl font-semibold ${cls}`}>{value}</p>
      {sub && <p className="text-[11px] text-muted">{sub}</p>}
    </div>
  );
  return (
    <section className="pop-in rounded-3xl bg-paper p-4">
      <p className="mb-2 text-sm font-semibold">📋 {t("การ์ดประเมินการเคลื่อนไหว", "Mobility ScoreCard")}</p>
      <div className="grid grid-cols-2 gap-2">
        {cell(t("ความเสี่ยงหกล้ม", "Fall risk"), t(risk.th, risk.en), undefined, risk.cls)}
        {cell(t("ลุกเดิน (TUG)", "Timed Up and Go"), `${a.tugSeconds} s`, first !== a ? t(`เดิม ${first.tugSeconds} วิ`, `was ${first.tugSeconds} s`) : t("ปกติ < 13.5 วิ", "normal < 13.5 s"))}
        {cell(t("ปวดเข่า", "Knee pain"), `${a.pain}/10`, first !== a ? t(`เดิม ${first.pain}/10`, `was ${first.pain}/10`) : undefined)}
        {cell(t("งอเข่าได้", "Knee bend"), `${a.flexionDeg}°`, first !== a ? t(`เดิม ${first.flexionDeg}°`, `was ${first.flexionDeg}°`) : undefined)}
      </div>
    </section>
  );
}

function AlertCard({ status, s }: { status: Status; s: AppState }) {
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<AdvicePlan | null>(null);
  const [loading, setLoading] = useState(false);
  const red = status.level === "red";
  const has = (sku: string) => s.orders.some((o) => o.sku === sku);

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
          parent: { age: s.parent.age, conditions: s.parent.conditions, meds: s.parent.meds, province: s.parent.province },
        }),
      });
      const out = (await res.json()) as AdvicePlan;
      setPlan(out);
      actions.feed("ai", "AI เขียนแผนคำแนะนำ", `AI drafted an advice plan for ${s.payer.name} (${out.source})`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={`pop-in rounded-3xl p-4 ${red ? "bg-bad-soft" : "bg-warn-soft"}`}>
      <p className={`mb-1 text-xs font-semibold ${red ? "text-bad" : "text-warn"}`}>{t("เกิดอะไรขึ้น", "What happened")}</p>
      <p className="mb-3 font-semibold leading-snug">
        {red ? t("ความดันแม่สูงเกินเกณฑ์", "Mum's BP is over the safe limit") : t("ความดันแม่เริ่มขยับขึ้น ก่อนจะเป็นปัญหา", "Mum's BP is drifting up, before it becomes a crisis")}
      </p>
      <p className={`mb-1 text-xs font-semibold ${red ? "text-bad" : "text-warn"}`}>{t("ทำไม (กฎที่ตั้งไว้)", "Why (the rule)")}</p>
      <ul className="mb-3 space-y-1 text-sm">
        {status.hits.map((h) => (
          <li key={h.ruleId}>
            • {t(h.th, h.en)} <span className="text-[11px] text-muted">({h.ruleId})</span>
          </li>
        ))}
      </ul>
      <p className={`mb-2 text-xs font-semibold ${red ? "text-bad" : "text-warn"}`}>{t("ทำอะไรได้บ้าง", "What to do")}</p>
      <div className="grid grid-cols-3 gap-2 text-center text-[12px] font-semibold leading-tight">
        <button onClick={callParent} className="rounded-2xl bg-paper px-1 py-3 hover:ring-2 hover:ring-indigo/30">
          <span className="block text-xl" aria-hidden>📞</span>
          {t("โทรหาแม่", "Call Mum")}
        </button>
        <button onClick={() => buy("nurse-visit")} disabled={has("nurse-visit")} className="rounded-2xl bg-indigo px-1 py-3 text-white hover:bg-indigo/90 disabled:bg-ok">
          <span className="block text-xl" aria-hidden>🏡</span>
          {has("nurse-visit") ? t("✓ ส่งพยาบาลแล้ว", "✓ Nurse sent") : t("ส่งพยาบาล ฿400", "Send nurse ฿400")}
        </button>
        <button onClick={() => buy("teleconsult")} disabled={has("teleconsult")} className="rounded-2xl bg-paper px-1 py-3 hover:ring-2 hover:ring-indigo/30 disabled:text-ok">
          <span className="block text-xl" aria-hidden>🩺</span>
          {has("teleconsult") ? t("✓ จองแล้ว", "✓ Booked") : t("หมอออนไลน์ ฿350", "Doctor ฿350")}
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
  const sc = SCENARIOS[s.scenario];
  const p = s.parent;
  const hit = currentStatus(s).hits.find((h) => h.level === "emergency");
  const escort = sc.shop.find((i) => i.sku === "escort");
  const escortBought = s.orders.some((o) => o.sku === "escort");
  return (
    <div className="pop-in absolute inset-0 z-20 flex flex-col overflow-y-auto bg-sos px-5 pb-5 pt-11 text-white" role="alertdialog" aria-label="Emergency">
      <p className="text-2xl font-bold">🔴 {t("แจ้งเตือนสีแดง", "Red alert")}</p>
      <p className="mt-1 text-[15px] leading-snug text-white/90">{hit ? t(hit.th, hit.en) : ""}</p>

      <a href="tel:1669" onClick={() => actions.feed("action", `${s.payer.nameTh}โทร 1669`, `${s.payer.name} called 1669`)} className="mt-4 block rounded-3xl bg-paper py-4 text-center text-2xl font-bold text-sos">
        📞 {t("โทร 1669", "Call 1669")}
      </a>

      {escort && (
        <button
          onClick={() => buy("escort")}
          disabled={escortBought}
          className="mt-2 rounded-3xl border-2 border-white/70 py-3 text-center font-semibold hover:bg-white/10 disabled:border-transparent disabled:bg-white/15"
        >
          {escortBought ? t("✓ อนุมัติแล้ว รถพยาบาลถึงใน 12 นาที", "✓ Authorised. Ambulance ETA 12 min") : t(`🚑 อนุมัติรถพยาบาล + ผู้ช่วย · ฿${escort.price.toLocaleString()}`, `🚑 Authorise ambulance + escort · ฿${escort.price.toLocaleString()}`)}
        </button>
      )}

      <div className="mt-3 space-y-2 text-[14px]">
        <a href="https://maps.google.com/?q=16.4322,102.8236" target="_blank" rel="noreferrer" className="block rounded-2xl bg-white/12 px-4 py-2.5 hover:bg-white/20">
          📍 {t(`ตำแหน่ง GPS สด: บ้าน${p.titleTh}, ${p.provinceTh} (ตัวอย่าง)`, `Live GPS: ${p.title}'s home, ${p.province} (demo)`)}
        </a>
        {s.scenario === "bp" && (
          <div className="rounded-2xl bg-white/12 px-4 py-2.5">
            <p className="mb-1">🎙️ {t(`บันทึกประเมินอาการจาก${sc.nurseTh}`, `Triage note from ${sc.nurse}`)}</p>
            <audio src="/demo/nurse-triage.m4a" controls className="h-8 w-full" />
            <p className="mt-1 text-[12px] text-white/80">
              {t("ปวดหัวมากทันที เวียนหัว รู้สึกตัวดี พูดชัด แขนขาไม่อ่อนแรง อสม.ถึงใน 15 นาที", "Sudden severe headache + dizziness. Alert, speech clear, no weakness. Volunteer arriving in 15 min.")}
            </p>
          </div>
        )}
        <p className="rounded-2xl bg-white/12 px-4 py-2.5">
          🛵 {s.flags.volunteerArrived ? t("อสม. อยู่ด้วยแล้ว", "Volunteer is with them now") : t("อสม. ในพื้นที่กำลังไป (~15 นาที)", "Local volunteer on the way (~15 min)")}
        </p>
      </div>
      <button onClick={() => actions.dismissEmergency()} className="mt-auto pt-3 text-sm text-white/70 underline">
        {t("ปิดหน้านี้ (จัดการแล้ว)", "Close (handled)")}
      </button>
    </div>
  );
}
