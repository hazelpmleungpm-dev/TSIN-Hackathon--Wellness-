"use client";
// Payer side (the son or daughter in the city): "your parent's health at a glance".
// Calm and glanceable; every button changes something on the parent's phone.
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

type Tab = "home" | "progress" | "reminders" | "more";
type T = (th: string, en: string) => string;

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);
const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

function plainSentence(status: Status, s: AppState, t: T) {
  const p = s.parent;
  const top = status.hits[0];
  if (status.level === "emergency") return t(`${p.titleTh}ต้องการความช่วยเหลือด่วน`, `${p.title} needs urgent help`);
  if (top) return t(top.th, top.en);
  if (s.scenario === "knee") return t("พ่อเคลื่อนไหวดีขึ้น ความเสี่ยงหกล้มลดลง", "Dad is moving better and his fall risk is down. Lovely progress.");
  return t("ความดันอยู่ในเป้าหมาย กินยาครบ ทำได้ดีมาก", "BP is on target and pills are taken. Great steps today.");
}

function Dashboard({ s }: { s: AppState }) {
  const { t } = useT();
  const [tab, setTab] = useState<Tab>("home");
  const status = currentStatus(s);
  const p = s.parent;
  const lastFlag = [...s.checkins].reverse().find((c) => c.symptoms.some((x) => RED_FLAGS.includes(x)));
  const showEmergency = status.level === "emergency" && lastFlag && (!s.emergencyDismissedAt || s.emergencyDismissedAt < lastFlag.timestamp);

  // A new LINE notification brings the payer back to Home, scrolled to the top, so the audience sees it.
  const noticeCount = s.notices.length;
  const [seenNotices, setSeenNotices] = useState(noticeCount);
  if (noticeCount !== seenNotices) {
    setSeenNotices(noticeCount);
    setTab("home");
  }
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [noticeCount, tab]);

  const hour = new Date().getHours();
  const greet = hour < 12 ? t("อรุณสวัสดิ์", "Good morning") : hour < 18 ? t("สวัสดีตอนบ่าย", "Good afternoon") : t("สวัสดีตอนเย็น", "Good evening");

  return (
    <div className="relative flex h-full flex-col bg-mist">
      <header className="flex items-center justify-between px-5 pb-3 pt-10">
        <div>
          <p className="text-[14px] font-medium text-muted">{greet}</p>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{t(`คุณ${s.payer.nameTh}`, s.payer.name)}</h1>
        </div>
        <span className="grid size-12 place-items-center rounded-full bg-sand text-lg font-bold text-indigo ring-2 ring-paper" aria-hidden>
          {s.payer.name[0]}
        </span>
      </header>

      <div ref={scrollRef} className="scroll-thin flex-1 space-y-3 overflow-y-auto px-4 pb-4">
        {tab === "home" && <HomeTab s={s} status={status} goto={setTab} />}
        {tab === "progress" && <ProgressTab s={s} />}
        {tab === "reminders" && <RemindersTab s={s} />}
        {tab === "more" && <MoreTab s={s} />}
        <Disclaimer className="pt-1" />
      </div>

      <BottomNav tab={tab} setTab={setTab} />
      {showEmergency && <EmergencyScreen s={s} />}
      <span className="sr-only">{p.name}</span>
    </div>
  );
}

// ---------------- tabs ----------------

function HomeTab({ s, status, goto }: { s: AppState; status: Status; goto: (t: Tab) => void }) {
  const { t } = useT();
  const sc = SCENARIOS[s.scenario];
  const p = s.parent;
  return (
    <>
      <TodayCard s={s} status={status} />
      <Metrics s={s} />
      {sc.id === "bp" && (status.level === "red" || status.level === "yellow") && <AlertCard key={status.level} status={status} s={s} />}

      <section className="space-y-2">
        <Row
          icon={sc.id === "bp" ? "🩺" : "🦵"}
          tint="bg-[#dfe8f3]"
          title={sc.id === "bp" ? t("ขอให้แม่วัดความดัน", "Ask Mum for a BP check") : t("ถามพ่อเรื่องเข่า", "Ask Dad about his knee")}
          sub={t(`${p.titleTh}จะได้รับข้อความใน LINE`, `${p.title} gets a prompt on LINE`)}
          onClick={askCheck}
        />
        <Row icon="💛" tint="bg-marigold-soft" title={t("ส่งกำลังใจ", "Send love")} sub={t("ข้อความสั้นๆ ให้ชื่นใจ", "A short message to brighten their day")} onClick={sendLove} />
        <Row icon="📞" tint="bg-indigo-soft" title={t(`โทรหา${p.titleTh}`, `Call ${p.title}`)} sub={t("โทรผ่าน LINE", "Voice call on LINE")} onClick={callParent} />
      </section>

      {sc.id === "bp" ? (
        <Shop title={t("แนะนำสำหรับแม่", "Recommended for Mum")} items={sc.shop.filter((i) => ["meals-lowsalt", "heart-pack"].includes(i.sku))} s={s} />
      ) : (
        <>
          {s.flags.clipUploaded && <ClipCard />}
          {s.flags.caneFitted && (
            <section className="pop-in rounded-2xl bg-ok-soft p-4 text-[14px]">
              <p className="font-semibold text-ok">📸 {t("รูปยืนยัน: พ่อใช้ไม้เท้าใหม่ และติดราวจับแล้ว", "Photo: Dad with his new cane; grab bars installed")}</p>
            </section>
          )}
          <Shop
            title={t("ชุดฟื้นฟูสำหรับพ่อ", "Dad's recovery bundle")}
            items={sc.shop.filter((i) => ["physio-plan", "joint-pack"].includes(i.sku) || (s.flags.homeAudit && ["quad-cane", "bath-safety"].includes(i.sku)))}
            s={s}
            locked={s.assessments.length === 0 ? t("ปลดล็อกหลังพยาบาลประเมินการเคลื่อนไหว", "Unlocks after the nurse's mobility check") : undefined}
          />
        </>
      )}

      <Notices notices={s.notices} limit={3} onAll={() => goto("reminders")} />
    </>
  );
}

function ProgressTab({ s }: { s: AppState }) {
  const { t } = useT();
  const p = s.parent;
  return (
    <>
      <SectionTitle title={t("ความคืบหน้า", "Progress")} sub={t("7 วันล่าสุด", "Last 7 days")} />
      {s.scenario === "bp" ? (
        <>
          <section className="rounded-2xl bg-paper p-4">
            <BpChart readings={s.readings} target={p.carePlan ? { sys: p.carePlan.targetSys, dia: p.carePlan.targetDia } : undefined} />
            <Retention s={s} />
          </section>
          <PillDots s={s} />
        </>
      ) : (
        <>
          <ScoreCard s={s} />
          <section className="rounded-2xl bg-paper p-4">
            <PainChart checkins={s.checkins} />
          </section>
          <ExerciseDots s={s} />
          {s.flags.clipUploaded && <ClipCard />}
        </>
      )}
    </>
  );
}

function RemindersTab({ s }: { s: AppState }) {
  const { t } = useT();
  const p = s.parent;
  const takenToday = s.checkins.some((c) => isToday(c.timestamp) && c.tookMeds === true);
  const stretchedToday = s.checkins.some((c) => isToday(c.timestamp) && c.exercise);
  return (
    <>
      <SectionTitle title={t("การเตือน", "Reminders")} sub={t(`กิจวัตรของ${p.titleTh}วันนี้`, `${p.title}'s routine today`)} />
      <section className="space-y-2">
        {p.meds.map((m) => (
          <RoutineRow key={m.name} icon="💊" title={m.name} sub={t(`เวลา ${m.times.join(", ")}`, `At ${m.times.join(", ")}`)} done={takenToday} t={t} />
        ))}
        {s.scenario === "knee" && <RoutineRow icon="🧘" title={t("ยืดเหยียด 5 นาที", "5-minute stretches")} sub={t("ทำตามเสียงผ่านลำโพง", "Voice-guided, on speakerphone")} done={stretchedToday} t={t} />}
        {s.scenario === "bp" && <RoutineRow icon="🚶" title={t("เดินเร็ว 20 นาที", "Brisk 20-minute walk")} sub={t("ทางเลือก ไม่บังคับ", "Optional wellness action")} done={false} t={t} />}
      </section>
      <Notices notices={s.notices} limit={20} />
    </>
  );
}

function MoreTab({ s }: { s: AppState }) {
  const { t } = useT();
  const sc = SCENARIOS[s.scenario];
  const p = s.parent;
  return (
    <>
      <SectionTitle title={t("เพิ่มเติม", "More")} />
      <section className="rounded-2xl bg-paper p-4">
        <p className="mb-2 text-[14px] font-semibold">{t("โรคประจำตัว", "Conditions")}</p>
        <ConditionChips ids={p.conditions} />
      </section>
      {p.carePlan && (
        <section className="rounded-2xl bg-paper p-4">
          <p className="mb-2 text-[14px] font-semibold">{t("แผนดูแล 90 วัน", "90-day care plan")} ✓</p>
          <ol className="list-decimal space-y-1 pl-5 text-[14px]">
            {p.carePlan.steps.map((st, i) => (
              <li key={i}>{t(st.th, st.en)}</li>
            ))}
          </ol>
        </section>
      )}
      <Shop title={t("บริการทั้งหมด", "All care services")} items={sc.shop.filter((i) => i.sku !== "escort")} s={s} />
      <section className="rounded-2xl bg-paper p-4 text-[14px]">
        <p className="mb-1 font-semibold">{t("ความเป็นส่วนตัว (PDPA)", "Privacy (PDPA)")}</p>
        <p className="text-muted">{t(`${p.titleTh}ยินยอมเองแล้ว ข้อมูลแชร์กับคุณและทีมดูแลในพื้นที่เท่านั้น ลบได้ทุกเมื่อ`, `${p.title} gave consent herself. Data is shared only with you and the local care team, and can be deleted any time.`)}</p>
      </section>
    </>
  );
}

// ---------------- building blocks ----------------

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="px-1 pt-1">
      <h2 className="text-[24px] font-semibold tracking-tight">{title}</h2>
      {sub && <p className="text-[13px] text-muted">{sub}</p>}
    </div>
  );
}

function TodayCard({ s, status }: { s: AppState; status: Status }) {
  const { t, lang } = useT();
  const p = s.parent;
  const last = s.checkins.at(-1);
  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-soft to-[#e8efe6] p-4" aria-live="polite">
      <Hills />
      <div className="relative">
        <p className="text-[24px] font-semibold leading-none tracking-tight">{t("วันนี้", "Today")}</p>
        <p className="mt-1 text-[13px] text-muted">
          {t(`${p.titleTh}${p.nameTh}`, `${p.title} (${p.name})`)} · {p.age} · {t(p.provinceTh, p.province)}
        </p>
        <div className="mt-3">
          <LevelBadge level={status.level} />
        </div>
        <p className="mt-2 max-w-[78%] text-[15px] leading-snug">{plainSentence(status, s, t)}</p>
        {last && (
          <p className="mt-2 text-[12px] text-muted">
            {t("อัปเดตล่าสุด", "Last update")} {fmtTime(last.timestamp, lang)}
          </p>
        )}
      </div>
    </section>
  );
}

function Hills() {
  return (
    <svg viewBox="0 0 160 100" className="pointer-events-none absolute -right-2 bottom-0 h-24 w-40" aria-hidden>
      <circle cx="112" cy="40" r="17" fill="#e9d29b" opacity="0.9" />
      <path d="M0 100 C 40 55, 80 70, 160 45 L160 100 Z" fill="#a9c9bb" />
      <path d="M20 100 C 70 70, 110 85, 160 70 L160 100 Z" fill="#6f9f91" opacity="0.85" />
    </svg>
  );
}

function Metric({ icon, tint, label, value, unit, sub }: { icon: string; tint: string; label: string; value: string; unit?: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-paper p-3">
      <div className="flex items-center gap-2">
        <span className={`grid size-9 shrink-0 place-items-center rounded-full text-lg ${tint}`} aria-hidden>
          {icon}
        </span>
        <span className="text-[13px] font-medium text-muted">{label}</span>
      </div>
      <p className="mt-2 text-[24px] font-semibold leading-none tracking-tight">
        {value}
        {unit && <span className="ml-1 text-[12px] font-medium text-muted">{unit}</span>}
      </p>
      {sub && <p className="mt-1 text-[11px] text-muted">{sub}</p>}
    </div>
  );
}

function Metrics({ s }: { s: AppState }) {
  const { t, lang } = useT();
  const today = s.checkins.filter((c) => isToday(c.timestamp));
  if (s.scenario === "bp") {
    const r = s.readings.filter((x) => x.confirmed).sort((a, b) => a.timestamp.localeCompare(b.timestamp)).at(-1);
    const pill = [...today].reverse().find((c) => c.tookMeds != null);
    const mood = [...s.checkins].reverse().find((c) => c.mood);
    const moodWord = mood?.mood === "good" ? t("ดี", "Good") : mood?.mood === "ok" ? t("พอใช้", "OK") : mood?.mood === "bad" ? t("ไม่ดี", "Not good") : "—";
    return (
      <div className="grid grid-cols-2 gap-2">
        <Metric icon="💧" tint="bg-[#dfe8f3]" label={t("ความดัน", "Blood pressure")} value={r ? `${r.sys}/${r.dia}` : "—"} unit="mmHg" sub={r ? fmtTime(r.timestamp, lang) : undefined} />
        <Metric icon="❤️" tint="bg-bad-soft" label={t("ชีพจร", "Pulse")} value={r?.pulse ? String(r.pulse) : "—"} unit="bpm" />
        <Metric icon="💊" tint="bg-indigo-soft" label={t("ยาวันนี้", "Pills today")} value={pill?.tookMeds ? t("กินแล้ว", "Taken") : t("ยังไม่กิน", "Not yet")} sub={pill?.tookMeds ? `✓ ${fmtTime(pill.timestamp, lang)}` : undefined} />
        <Metric icon="💬" tint="bg-marigold-soft" label={t("ความรู้สึก", "Mood")} value={moodWord} sub={mood ? fmtTime(mood.timestamp, lang) : undefined} />
      </div>
    );
  }
  const a = s.assessments.at(-1);
  const pain = [...s.checkins].reverse().find((c) => c.pain != null);
  const stretched = today.some((c) => c.exercise);
  return (
    <div className="grid grid-cols-2 gap-2">
      <Metric icon="🦵" tint="bg-bad-soft" label={t("ปวดเข่า", "Knee pain")} value={pain?.pain != null ? `${pain.pain}` : "—"} unit="/10" sub={pain ? fmtTime(pain.timestamp, lang) : undefined} />
      <Metric icon="⏱️" tint="bg-[#dfe8f3]" label={t("ลุกเดิน (TUG)", "Up and Go")} value={a ? `${a.tugSeconds}` : "—"} unit="s" sub={a ? (a.tugSeconds >= 13.5 ? t("เสี่ยงหกล้มสูง", "High fall risk") : t("ความเสี่ยงลดลง", "Lower fall risk")) : t("รอพยาบาล", "Awaiting nurse")} />
      <Metric icon="📐" tint="bg-marigold-soft" label={t("งอเข่าได้", "Knee bend")} value={a ? `${a.flexionDeg}` : "—"} unit="°" />
      <Metric icon="🧘" tint="bg-indigo-soft" label={t("ยืดเหยียด", "Stretches")} value={stretched ? t("ทำแล้ว", "Done") : t("ยังไม่ทำ", "Not yet")} sub={stretched ? "✓" : undefined} />
    </div>
  );
}

function Row({ icon, tint, title, sub, onClick }: { icon: string; tint: string; title: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-paper p-3 text-left hover:bg-indigo-faint active:scale-[0.99]">
      <span className={`grid size-11 shrink-0 place-items-center rounded-full text-xl ${tint}`} aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-tight">{title}</span>
        <span className="block text-[13px] text-muted">{sub}</span>
      </span>
      <span className="text-xl text-muted" aria-hidden>
        ›
      </span>
    </button>
  );
}

function RoutineRow({ icon, title, sub, done, t }: { icon: string; title: string; sub: string; done: boolean; t: T }) {
  return (
    <div className="flex min-h-14 items-center gap-3 rounded-2xl bg-paper p-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo-soft text-xl" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-tight">{title}</span>
        <span className="block text-[13px] text-muted">{sub}</span>
      </span>
      <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${done ? "bg-ok-soft text-ok" : "bg-mist text-muted"}`}>{done ? `✓ ${t("เสร็จแล้ว", "Done today")}` : t("รอทำ", "To do")}</span>
    </div>
  );
}

function ConditionChips({ ids }: { ids: string[] }) {
  const { t } = useT();
  return (
    <ul className="flex flex-wrap gap-1.5">
      {ids.map((id) => {
        const c = conditionById(id);
        return (
          <li key={id} className="rounded-full bg-indigo-soft px-2.5 py-1 text-[12px] font-medium text-indigo">
            {c ? t(c.labelTh, c.label) : id}
          </li>
        );
      })}
    </ul>
  );
}

function ClipCard() {
  const { t } = useT();
  return (
    <section className="pop-in rounded-2xl bg-paper p-4">
      <p className="mb-2 text-[14px] font-semibold">🎬 {t("คลิปจากนักกายภาพนก", "Clip from Physio Nok")}</p>
      <div className="grid aspect-video place-items-center rounded-xl bg-indigo-soft text-center">
        <div>
          <p className="text-4xl" aria-hidden>
            🦵▶
          </p>
          <p className="mt-1 text-[13px] text-muted">{t("งอเข่า 95° → 110° ท่าถูกต้อง", "Knee bend 95° → 110°, good form")}</p>
        </div>
      </div>
    </section>
  );
}

function BottomNav({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  const { t } = useT();
  const items: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "home", label: t("หน้าหลัก", "Home"), icon: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1v-7.5Z" /> },
    { id: "progress", label: t("ความคืบหน้า", "Progress"), icon: <path d="M6 19V11M12 19V6M18 19v-5" /> },
    { id: "reminders", label: t("การเตือน", "Reminders"), icon: <path d="M5 7.5h14V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7.5ZM5 7.5V6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v1.5M9 3.5v3M15 3.5v3M9 13l2 2 4-4" /> },
    { id: "more", label: t("เพิ่มเติม", "More"), icon: <path d="M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 20c.8-3.4 3.6-5.5 7-5.5s6.2 2.1 7 5.5" /> },
  ];
  return (
    <nav className="grid grid-cols-4 border-t border-line bg-paper px-2 pb-4 pt-1.5" aria-label={t("เมนู", "Main")}>
      {items.map((it) => {
        const on = tab === it.id;
        return (
          <button key={it.id} onClick={() => setTab(it.id)} aria-current={on ? "page" : undefined} className={`flex min-h-11 flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium ${on ? "text-indigo" : "text-muted hover:text-indigo"}`}>
            <span className={`grid h-7 w-12 place-items-center rounded-full ${on ? "bg-indigo-soft" : ""}`}>
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {it.icon}
              </svg>
            </span>
            {it.label}
          </button>
        );
      })}
    </nav>
  );
}

const TONE: Record<PayerNotice["tone"], string> = {
  good: "border-l-ok",
  warn: "border-l-warn",
  bad: "border-l-bad",
  info: "border-l-marigold",
};

function Notices({ notices, limit, onAll }: { notices: PayerNotice[]; limit: number; onAll?: () => void }) {
  const { t, lang } = useT();
  if (notices.length === 0) return null;
  return (
    <section className="rounded-2xl bg-paper p-3">
      <div className="mb-1.5 flex items-baseline justify-between px-1">
        <p className="text-[14px] font-semibold">{t("แจ้งเตือนใน LINE", "LINE notifications")}</p>
        {onAll && notices.length > limit && (
          <button onClick={onAll} className="text-[12px] font-medium text-marigold hover:underline">
            {t("ดูทั้งหมด", "See all")}
          </button>
        )}
      </div>
      <ul className="space-y-1.5">
        {[...notices]
          .reverse()
          .slice(0, limit)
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
    <section className="rounded-2xl bg-paper p-4">
      <p className="mb-2 text-[14px] font-semibold">{title}</p>
      {locked ? (
        <p className="rounded-xl border border-dashed border-line p-3 text-[13px] text-muted">{locked}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => {
            const owned = s.orders.some((o) => o.sku === i.sku);
            return (
              <li key={i.sku} className="pop-in flex items-center gap-3 rounded-xl bg-indigo-faint p-2.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-paper text-xl" aria-hidden>
                  {i.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold leading-tight">{t(i.titleTh, i.title)}</p>
                  <p className="text-[12px] leading-snug text-muted">{t(i.blurbTh, i.blurb)}</p>
                </div>
                {owned ? (
                  <span className="shrink-0 rounded-full bg-ok-soft px-2.5 py-1 text-[12px] font-semibold text-ok">✓ {t("ใช้งาน", "Active")}</span>
                ) : (
                  <button onClick={() => buy(i.sku)} className="min-h-11 shrink-0 rounded-xl bg-indigo px-2.5 py-1.5 text-center text-white hover:bg-indigo/90">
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
      {t(`ความดันแม่ลดลง ${drop} จุดตั้งแต่ตรวจ (${base} → เฉลี่ย ${avg})`, `Mum's BP is down ${drop} points since her check-up (${base} → ${avg} average)`)}
    </p>
  );
}

function PillDots({ s }: { s: AppState }) {
  const { t, lang } = useT();
  const pills = pillHistory(s.checkins, new Date(), 7);
  return (
    <section className="rounded-2xl bg-paper p-4">
      <p className="mb-2 text-[14px] font-semibold">{t("กินยา 7 วัน (จากกล่องยา)", "Pills, 7 days (from the pillbox)")}</p>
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
    <section className="rounded-2xl bg-paper p-4">
      <p className="mb-2 text-[14px] font-semibold">{t("ยืดเหยียด 7 วัน", "Stretches, 7 days")}</p>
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
            <span className={`grid size-8 place-items-center rounded-full text-sm font-bold ${v === true ? "bg-ok text-white" : v === false ? "border-2 border-bad text-bad" : "border-2 border-dashed border-line text-muted"}`}>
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
    return <section className="rounded-2xl border border-dashed border-line bg-paper/60 p-4 text-[13px] text-muted">📋 {t("การ์ดประเมินการเคลื่อนไหว: รอพยาบาลจันทร์ไปเยี่ยมบ้าน", "Mobility ScoreCard: waiting for Nurse Jan's home visit")}</section>;
  }
  const risk = a.tugSeconds >= 13.5 ? { th: "สูง", en: "High", cls: "text-bad" } : { th: "ลดลง", en: "Lower", cls: "text-ok" };
  const cell = (label: string, value: string, sub?: string, cls = "") => (
    <div className="rounded-xl bg-indigo-faint p-2.5">
      <p className="text-[11px] text-muted">{label}</p>
      <p className={`text-xl font-semibold ${cls}`}>{value}</p>
      {sub && <p className="text-[11px] text-muted">{sub}</p>}
    </div>
  );
  return (
    <section className="pop-in rounded-2xl bg-paper p-4">
      <p className="mb-2 text-[14px] font-semibold">📋 {t("การ์ดประเมินการเคลื่อนไหว", "Mobility ScoreCard")}</p>
      <div className="grid grid-cols-2 gap-2">
        {cell(t("ความเสี่ยงหกล้ม", "Fall risk"), t(risk.th, risk.en), undefined, risk.cls)}
        {cell(t("ลุกเดิน (TUG)", "Timed Up and Go"), `${a.tugSeconds} s`, first !== a ? t(`เดิม ${first.tugSeconds} วิ`, `was ${first.tugSeconds} s`) : t("ปกติ < 13.5 วิ", "typical < 13.5 s"))}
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
  const label = red ? "text-bad" : "text-warn";

  async function loadAdvice() {
    setOpen((o) => !o);
    if (plan || loading) return;
    setLoading(true);
    try {
      const res = await apiFetch("/api/advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level: status.level, hits: status.hits, readings: s.readings, checkins: s.checkins, parent: { age: s.parent.age, conditions: s.parent.conditions, meds: s.parent.meds, province: s.parent.province } }),
      });
      const out = (await res.json()) as AdvicePlan;
      setPlan(out);
      actions.feed("ai", "AI เขียนแผนคำแนะนำ", `AI drafted an advice plan for ${s.payer.name} (${out.source})`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={`pop-in rounded-2xl border-l-4 p-4 ${red ? "border-l-bad bg-bad-soft" : "border-l-warn bg-warn-soft"}`}>
      <p className={`mb-1 text-[12px] font-semibold ${label}`}>{t("เกิดอะไรขึ้น", "What happened")}</p>
      <p className="mb-3 text-[15px] font-semibold leading-snug">{red ? t("ความดันแม่สูงเกินเกณฑ์", "Mum's BP is over the safe limit") : t("ความดันแม่เริ่มขยับขึ้น ก่อนจะเป็นปัญหา", "Mum's BP is drifting up. Catch it early.")}</p>
      <p className={`mb-1 text-[12px] font-semibold ${label}`}>{t("ทำไม (กฎที่ตั้งไว้)", "Why (the rule)")}</p>
      <ul className="mb-3 space-y-1 text-[14px]">
        {status.hits.map((h) => (
          <li key={h.ruleId}>
            • {t(h.th, h.en)} <span className="text-[11px] text-muted">({h.ruleId})</span>
          </li>
        ))}
      </ul>
      <p className={`mb-2 text-[12px] font-semibold ${label}`}>{t("ทำอะไรได้บ้าง", "What to do")}</p>
      <div className="grid grid-cols-3 gap-2 text-center text-[12px] font-semibold leading-tight">
        <button onClick={callParent} className="min-h-11 rounded-xl bg-paper px-1 py-3 hover:ring-2 hover:ring-indigo/30">
          <span className="block text-xl" aria-hidden>📞</span>
          {t("โทรหาแม่", "Call Mum")}
        </button>
        <button onClick={() => buy("nurse-visit")} disabled={has("nurse-visit")} className="min-h-11 rounded-xl bg-indigo px-1 py-3 text-white hover:bg-indigo/90 disabled:bg-ok">
          <span className="block text-xl" aria-hidden>🏡</span>
          {has("nurse-visit") ? t("✓ ส่งพยาบาลแล้ว", "✓ Nurse sent") : t("ส่งพยาบาล ฿400", "Send nurse ฿400")}
        </button>
        <button onClick={() => buy("teleconsult")} disabled={has("teleconsult")} className="min-h-11 rounded-xl bg-paper px-1 py-3 hover:ring-2 hover:ring-indigo/30 disabled:text-ok">
          <span className="block text-xl" aria-hidden>🩺</span>
          {has("teleconsult") ? t("✓ จองแล้ว", "✓ Booked") : t("หมอออนไลน์ ฿350", "Doctor ฿350")}
        </button>
      </div>
      <button onClick={loadAdvice} aria-expanded={open} className="mt-3 min-h-11 w-full rounded-xl bg-paper/70 py-2 text-[14px] font-medium">
        {open ? t("ซ่อนคำแนะนำ ▲", "Hide advice ▲") : t("ดูคำแนะนำ ▼", "See advice ▼")}
      </button>
      {open && (
        <div className="pop-in mt-3 rounded-xl bg-paper p-3 text-[14px]">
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
      <p className="text-[26px] font-bold">🔴 {t("แจ้งเตือนสีแดง", "Red alert")}</p>
      <p className="mt-1 text-[15px] leading-snug text-white/90">{hit ? t(hit.th, hit.en) : ""}</p>

      <a href="tel:1669" onClick={() => actions.feed("action", `${s.payer.nameTh}โทร 1669`, `${s.payer.name} called 1669`)} className="mt-4 block rounded-2xl bg-paper py-4 text-center text-2xl font-bold text-sos">
        📞 {t("โทร 1669", "Call 1669")}
      </a>

      {escort && (
        <button onClick={() => buy("escort")} disabled={escortBought} className="mt-2 min-h-11 rounded-2xl border-2 border-white/70 py-3 text-center font-semibold hover:bg-white/10 disabled:border-transparent disabled:bg-white/15">
          {escortBought ? t("✓ อนุมัติแล้ว รถพยาบาลถึงใน 12 นาที", "✓ Authorised. Ambulance ETA 12 min") : t(`🚑 อนุมัติรถพยาบาล + ผู้ช่วย · ฿${escort.price.toLocaleString()}`, `🚑 Authorise ambulance + escort · ฿${escort.price.toLocaleString()}`)}
        </button>
      )}

      <div className="mt-3 space-y-2 text-[14px]">
        <a href="https://maps.google.com/?q=16.4322,102.8236" target="_blank" rel="noreferrer" className="block rounded-xl bg-white/12 px-4 py-2.5 hover:bg-white/20">
          📍 {t(`ตำแหน่ง GPS สด: บ้าน${p.titleTh}, ${p.provinceTh} (ตัวอย่าง)`, `Live GPS: ${p.title}'s home, ${p.province} (demo)`)}
        </a>
        {s.scenario === "bp" && (
          <div className="rounded-xl bg-white/12 px-4 py-2.5">
            <p className="mb-1">🎙️ {t(`บันทึกประเมินอาการจาก${sc.nurseTh}`, `Triage note from ${sc.nurse}`)}</p>
            <audio src="/demo/nurse-triage.m4a" controls className="h-8 w-full" />
            <p className="mt-1 text-[12px] text-white/80">{t("ปวดหัวมากทันที เวียนหัว รู้สึกตัวดี พูดชัด แขนขาไม่อ่อนแรง อสม.ถึงใน 15 นาที", "Sudden severe headache + dizziness. Alert, speech clear, no weakness. Volunteer arriving in 15 min.")}</p>
          </div>
        )}
        <p className="rounded-xl bg-white/12 px-4 py-2.5">🛵 {s.flags.volunteerArrived ? t("อสม. อยู่ด้วยแล้ว", "Volunteer is with them now") : t("อสม. ในพื้นที่กำลังไป (~15 นาที)", "Local volunteer on the way (~15 min)")}</p>
      </div>
      <button onClick={() => actions.dismissEmergency()} className="mt-auto min-h-11 pt-3 text-[14px] text-white/75 underline">
        {t("ปิดหน้านี้ (จัดการแล้ว)", "Close (handled)")}
      </button>
    </div>
  );
}
