"use client";
// Demo stage chrome: scenario tabs, the 4-step guide, and the parent's devices.
import { actions, useAppState } from "@/lib/store";
import { SCENARIOS } from "@/lib/scenarios";
import { deviceAction } from "@/lib/flows";
import type { ScenarioId } from "@/lib/types";
import { useT } from "./ui";

export function ScenarioTabs() {
  const s = useAppState();
  if (!s) return null;
  return (
    <div className="flex gap-1 rounded-full border border-line bg-paper p-1" role="tablist" aria-label="Scenario">
      {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
        <button
          key={id}
          role="tab"
          aria-selected={s.scenario === id}
          onClick={() => s.scenario !== id && actions.reset(id)}
          className={`rounded-full px-4 py-1.5 text-sm font-medium ${s.scenario === id ? "bg-indigo text-white" : "text-indigo hover:bg-indigo-faint"}`}
        >
          {SCENARIOS[id].tab}
        </button>
      ))}
    </div>
  );
}

export function StepGuide() {
  const s = useAppState();
  const { t } = useT();
  if (!s) return <div className="h-[86px]" />;
  const sc = SCENARIOS[s.scenario];
  const current = sc.steps.findIndex((st) => !st.done(s));
  return (
    <section aria-label="Demo steps">
      <ol className="grid grid-cols-4 gap-2">
        {sc.steps.map((st, i) => {
          const done = st.done(s);
          const active = i === current;
          return (
            <li
              key={st.title}
              className={`rounded-2xl border px-3 py-2 ${done ? "border-ok/30 bg-ok-soft" : active ? "border-marigold bg-paper shadow-[0_0_0_3px_rgba(111,159,145,0.25)]" : "border-line bg-paper/60"}`}
            >
              <p className={`text-[11px] font-semibold ${done ? "text-ok" : active ? "text-[#3f6f62]" : "text-muted"}`}>
                {done ? "✓ " : ""}
                {t(`ขั้นที่ ${i + 1}`, `Step ${i + 1}`)}
              </p>
              <p className="text-[14px] font-semibold leading-tight">{t(st.titleTh, st.title)}</p>
              {active && <p className="mt-0.5 text-[12px] leading-snug text-muted">{t(st.hintTh, st.hint)}</p>}
            </li>
          );
        })}
      </ol>
      {current === -1 && <p className="mt-2 text-center text-sm font-medium text-ok">{t("ครบทุกขั้นตอนแล้ว 🎉 กด \"เริ่มเดโมใหม่\" เพื่อเล่นอีกครั้ง", "All four steps done 🎉 Press \"Reset demo\" to run it again.")}</p>}
    </section>
  );
}

export function Devices() {
  const s = useAppState();
  const { t } = useT();
  if (!s) return null;
  const sc = SCENARIOS[s.scenario];
  return (
    <section className="w-[372px] rounded-2xl border border-line bg-paper/80 p-3">
      <p className="mb-2 text-[12px] font-semibold text-muted">
        {t(`อุปกรณ์ที่บ้าน${sc.parent.titleTh} (กดเพื่อจำลอง)`, `${sc.parent.title}'s devices at home (tap to simulate)`)}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {sc.devices.map((d) => (
          <button
            key={d.action}
            onClick={() => deviceAction(d.action)}
            className={`rounded-full px-3 py-1.5 text-[12px] font-semibold active:scale-95 ${d.danger ? "bg-bad text-white" : "bg-indigo-faint text-indigo hover:bg-indigo-soft"}`}
          >
            {d.icon} {d.label}
          </button>
        ))}
      </div>
    </section>
  );
}
