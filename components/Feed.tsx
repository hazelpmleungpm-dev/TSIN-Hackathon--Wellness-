"use client";
// Middle column: local care team actions, revenue from this family, and a
// "behind the scenes" feed showing which step was AI, a fixed rule, or a person.
import { useEffect, useRef } from "react";
import { useAppState } from "@/lib/store";
import { SCENARIOS } from "@/lib/scenarios";
import { teamAction } from "@/lib/flows";
import { fmtTime, useT } from "./ui";

const KIND = {
  parent: { th: "คน", en: "Person", cls: "bg-marigold-soft text-[#7a4a06]" },
  ai: { th: "AI", en: "AI", cls: "bg-indigo-soft text-indigo" },
  rule: { th: "กฎ", en: "Rule", cls: "bg-ok-soft text-ok" },
  action: { th: "ทำ", en: "Action", cls: "bg-mist-deep text-indigo" },
  money: { th: "฿", en: "฿", cls: "bg-[#efe3fb] text-[#5b2a86]" },
  team: { th: "ทีม", en: "Team", cls: "bg-[#dff0f3] text-[#1d5c68]" },
} as const;

export function CareTeam() {
  const s = useAppState();
  const { t } = useT();
  if (!s) return null;
  const sc = SCENARIOS[s.scenario];
  const list = sc.team.filter((a) => a.available(s));
  return (
    <section className="rounded-3xl border border-line bg-paper/80 p-3">
      <h2 className="mb-2 text-sm font-semibold">{t("ทีมดูแลในพื้นที่", "Local care team")}</h2>
      {list.length === 0 ? (
        <p className="text-[12px] text-muted">{t("ยังไม่มีงาน รอครอบครัวหรือระบบเรียก", "No jobs yet. They act when the family or the system calls them.")}</p>
      ) : (
        <ul className="space-y-1.5">
          {list.map((a) => {
            const done = a.done(s);
            return (
              <li key={a.id}>
                <button
                  onClick={() => teamAction(a.id)}
                  disabled={done}
                  className="flex w-full items-start gap-2 rounded-xl bg-[#dff0f3] px-2.5 py-2 text-left text-[12px] leading-snug text-[#123f48] hover:ring-2 hover:ring-[#1d5c68]/30 disabled:bg-mist disabled:text-muted"
                >
                  <span className="text-base" aria-hidden>
                    {done ? "✓" : a.icon}
                  </span>
                  <span>
                    <b>{a.who}</b>: {a.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function Revenue() {
  const s = useAppState();
  const { t } = useT();
  if (!s) return null;
  const gmv = s.orders.reduce((a, o) => a + o.price, 0);
  const net = s.orders.reduce((a, o) => a + o.price * o.takeRate, 0);
  const byKind = (k: string) => s.orders.filter((o) => o.kind === k).reduce((a, o) => a + o.price * o.takeRate, 0);
  const kinds = [
    { k: "subscription", label: t("สมาชิก", "Subscription") },
    { k: "consumable", label: t("ของใช้", "Consumables") },
    { k: "service", label: t("บริการ", "Services") },
    { k: "hardware", label: t("อุปกรณ์", "Hardware") },
    { k: "emergency", label: t("ฉุกเฉิน", "Emergency") },
  ].filter((x) => byKind(x.k) > 0);
  return (
    <section className="rounded-3xl border border-line bg-paper/80 p-3">
      <h2 className="text-sm font-semibold">{t("รายได้จากครอบครัวนี้", "Revenue from this family")}</h2>
      <div className="mt-1 flex items-baseline gap-3">
        <p className="text-2xl font-semibold tabular-nums">฿{Math.round(net).toLocaleString()}</p>
        <p className="text-[12px] text-muted">
          {t("ยอดใช้จ่ายรวม", "of")} ฿{gmv.toLocaleString()} {t("", "family spend")}
        </p>
      </div>
      {kinds.length > 0 && (
        <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted">
          {kinds.map((x) => (
            <span key={x.k}>
              {x.label} ฿{Math.round(byKind(x.k)).toLocaleString()}
            </span>
          ))}
        </p>
      )}
    </section>
  );
}

export default function Feed() {
  const s = useAppState();
  const { t, lang } = useT();
  const ref = useRef<HTMLOListElement>(null);
  const len = s?.feed.length ?? 0;
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [len]);
  if (!s) return null;
  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-3xl border border-line bg-paper/70 p-3">
      <h2 className="text-sm font-semibold">{t("เบื้องหลัง", "Behind the scenes")}</h2>
      <p className="mb-2 text-[11px] text-muted">{t("AI อ่านและอธิบาย · กฎตายตัวตัดสินระดับการแจ้งเตือน", "AI reads and explains. Fixed rules decide the alert level.")}</p>
      <ol ref={ref} className="scroll-thin flex-1 space-y-1.5 overflow-y-auto text-[12px]" aria-live="polite">
        {s.feed.length === 0 && <li className="rounded-xl border border-dashed border-line p-3 text-muted">{t("ทำตามขั้นตอนด้านบนเพื่อเริ่ม", "Follow the steps above to start")}</li>}
        {s.feed.map((e) => (
          <li key={e.id} className="pop-in flex gap-2">
            <span className={`h-fit shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${KIND[e.kind].cls}`}>{t(KIND[e.kind].th, KIND[e.kind].en)}</span>
            <span className="leading-snug">
              {t(e.th, e.en)} <span className="text-[10px] text-muted">{fmtTime(e.timestamp, lang)}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
