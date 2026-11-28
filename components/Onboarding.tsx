"use client";
// Scenario 1 onboarding, under 2 minutes: who → scan the paper discharge sheet →
// AI summary + 90-day plan → Mum's own consent → approve (starts the care cycle).
import { useRef, useState } from "react";
import { actions, apiFetch, useAppState } from "@/lib/store";
import { evaluateBaseline } from "@/lib/rules";
import { approvePlan } from "@/lib/flows";
import { shopItem } from "@/lib/scenarios";
import type { LabValues, ReadReportResult } from "@/lib/types";
import { CATEGORIES, CONDITIONS, conditionById, toggleCondition } from "@/lib/conditions";
import { Disclaimer, LevelBadge, SourceTag, toDataUrl, useT } from "./ui";


// Demo discharge sheets in public/demo/ (cached AI answers in lib/demo-cache.ts).
const DEMO_SHEETS = [
  { id: "discharge-sheet", src: "/demo/discharge-sheet.jpg", th: "ใช้ใบผลตรวจตัวอย่างของแม่", en: "Use Mum's demo sheet", subTh: "รพ.สต. ขอนแก่น · 145/92", subEn: "Provincial check-up · 145/92" },
  { id: "discharge-sheet-dad", src: "/demo/discharge-sheet-dad.jpg", th: "ใช้ใบผลตรวจตัวอย่างของพ่อ", en: "Use Dad's demo sheet", subTh: "รพ.สต. ขอนแก่น · ข้อเข่าเสื่อม", subEn: "Provincial check-up · knee osteoarthritis" },
];

const FIELDS: { key: keyof LabValues; th: string; en: string; unit: string }[] = [
  { key: "sys", th: "ความดันตัวบน", en: "BP top", unit: "mmHg" },
  { key: "dia", th: "ความดันตัวล่าง", en: "BP bottom", unit: "mmHg" },
  { key: "fastingGlucose", th: "น้ำตาลขณะอดอาหาร", en: "Fasting sugar", unit: "mg/dL" },
  { key: "hba1c", th: "น้ำตาลสะสม", en: "HbA1c", unit: "%" },
  { key: "ldl", th: "ไขมัน LDL", en: "LDL", unit: "mg/dL" },
  { key: "bmi", th: "ดัชนีมวลกาย", en: "BMI", unit: "" },
];

export default function Onboarding({ onDone }: { onDone?: () => void }) {
  const s = useAppState();
  const { t } = useT();
  const [step, setStep] = useState(1);
  const [conds, setConds] = useState<string[]>(["hypertension"]);
  const [report, setReport] = useState<ReadReportResult | null>(null);
  const [values, setValues] = useState<LabValues>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consented, setConsented] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!s) return null;
  const p = s.parent;
  const cycle = shopItem("bp", "care-cycle");

  async function readReport(src: string, file?: File, demoId?: string) {
    setLoading(true);
    setError(null);
    const dad = demoId === "discharge-sheet-dad";
    actions.feed("parent", `${s!.payer.nameTh}ถ่ายรูปใบผลตรวจของ${dad ? "พ่อ" : "แม่"}`, `${s!.payer.name} snapped ${dad ? "Dad" : "Mum"}'s paper discharge sheet`);
    try {
      const image = await toDataUrl(file ?? src);
      const res = await apiFetch("/api/read-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image, demoId }) });
      if (!res.ok) throw new Error();
      const out = (await res.json()) as ReadReportResult;
      setReport(out);
      setValues(out.values);
      actions.feed("ai", "AI อ่านใบผลตรวจ สรุปภาษาไทย และร่างแผน 90 วัน", `AI read the sheet (OCR), summarised it and drafted a 90-day plan (${out.source})`);
    } catch {
      setError(t("อ่านรูปนี้ไม่ได้ ลองรูปที่ชัดขึ้น หรือใช้ใบตัวอย่าง", "Couldn't read this image. Try a clearer photo or the demo sheet."));
    } finally {
      setLoading(false);
    }
  }

  const baseline = evaluateBaseline(values);

  function finish() {
    if (!report) return;
    actions.setParent({
      conditions: conds,
      baseline: { level: baseline.level, values, summaryTh: report.summaryTh, summaryEn: report.summaryEn, reasons: baseline.hits, source: report.source },
    });
    actions.feed("rule", `ค่าพื้นฐานจากกฎ: ${baseline.level.toUpperCase()}`, `Baseline from fixed rules: ${baseline.level.toUpperCase()}`);
    actions.feed("action", "แม่กดยอมรับการแชร์ข้อมูลสุขภาพ (PDPA) ใน LINE", "Mum accepted the health-data consent (PDPA) in LINE");
    approvePlan({ targetSys: 130, targetDia: 80, steps: report.plan, source: report.source });
    onDone?.();
  }

  return (
    <div className="flex h-full flex-col bg-mist">
      <header className="px-5 pb-2 pt-10">
        <p className="text-sm text-muted">{t(`ขั้นที่ ${step} จาก 3`, `Step ${step} of 3`)}</p>
        <div className="mt-2 flex gap-1.5" aria-hidden>
          {[1, 2, 3].map((i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-marigold" : "bg-line"}`} />
          ))}
        </div>
      </header>

      <div className="scroll-thin flex-1 overflow-y-auto px-5 pb-4">
        {step === 1 && (
          <div className="space-y-4 pt-2">
            <h2 className="text-xl font-semibold">{t("ดูแลใครอยู่คะ?", "Who are you caring for?")}</h2>
            <div className="rounded-2xl bg-paper p-4">
              <p className="text-lg font-semibold">{t(`แม่${p.nameTh}`, `Mum, Mae ${p.name}`)}</p>
              <p className="text-muted">
                {p.age} · {t(p.provinceTh, p.province)} · {t("อยู่คนเดียว", "lives alone")}
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold">{t("โรคประจำตัว (เลือกได้หลายข้อ)", "Conditions (choose any)")}</p>
              {CATEGORIES.map((cat) => (
                <fieldset key={cat.id} className="mt-3">
                  <legend className="mb-1.5 text-[12px] text-muted">{t(cat.labelTh, cat.label)}</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {CONDITIONS.filter((c) => c.category === cat.id).map((c) => {
                      const on = conds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          onClick={() => setConds(toggleCondition(conds, c.id))}
                          aria-pressed={on}
                          title={t(c.contextTh, c.context)}
                          className={`rounded-full border-2 px-3 py-1.5 text-[14px] ${on ? "border-indigo bg-indigo text-white" : "border-line bg-paper hover:border-indigo/40"}`}
                        >
                          {on ? "✓ " : ""}
                          {t(c.labelTh, c.label)}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
            {conds.length > 0 && (
              <div className="pop-in rounded-2xl bg-paper p-4">
                <p className="mb-2 text-sm font-semibold">{t("สิ่งที่เราจะแนะนำ", "What we'll suggest")}</p>
                <ul className="space-y-2 text-[13px] leading-snug">
                  {conds.map((id) => {
                    const c = conditionById(id);
                    if (!c) return null;
                    return (
                      <li key={id}>
                        <span className="font-semibold">{t(c.labelTh, c.label)}:</span> {t(c.bundleTh, c.bundle)}
                        <span className="block text-[12px] text-muted">{t(c.contextTh, c.context)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 pt-2">
            <h2 className="text-xl font-semibold">{t("ถ่ายรูปใบผลตรวจของพ่อหรือแม่", "Snap Mum's or Dad's paper discharge sheet")}</h2>
            {!report && (
              <>
                {DEMO_SHEETS.map((d) => (
                  <button key={d.id} onClick={() => readReport(d.src, undefined, d.id)} disabled={loading} className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-indigo/40 bg-paper p-3 text-left hover:border-marigold">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.src} alt="" className="h-20 w-16 rounded object-cover object-top" />
                    <span>
                      <span className="block font-semibold">{t(d.th, d.en)}</span>
                      <span className="text-sm text-muted">{t(d.subTh, d.subEn)}</span>
                    </span>
                  </button>
                ))}
                <button onClick={() => fileRef.current?.click()} disabled={loading} className="w-full rounded-full border-2 border-indigo py-3 font-medium">
                  {t("เลือกรูปจากเครื่อง", "Choose a photo")}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void readReport(URL.createObjectURL(f), f);
                    e.target.value = "";
                  }}
                />
                {loading && <p className="text-muted">{t("AI กำลังอ่าน…", "AI is reading the sheet…")}</p>}
                {error && <p className="text-bad">{error}</p>}
              </>
            )}
            {report && (
              <div className="pop-in space-y-3">
                <div className="rounded-2xl bg-paper p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold">{t("สรุปจาก AI", "AI summary")}</p>
                    <SourceTag source={report.source} />
                  </div>
                  <p className="text-[14px] leading-relaxed">{t(report.summaryTh, report.summaryEn)}</p>
                </div>
                <div className="rounded-2xl bg-paper p-4">
                  <p className="mb-2 text-sm font-semibold">{t("ค่าที่ AI อ่านได้ (แก้ได้ถ้าผิด)", "Values the AI read (fix if wrong)")}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {FIELDS.map((f) => (
                      <label key={f.key} className="rounded-xl bg-indigo-faint px-3 py-2">
                        <span className="block text-[11px] text-muted">{t(f.th, f.en)}</span>
                        <span className="flex items-baseline gap-1">
                          <input
                            value={values[f.key] ?? ""}
                            onChange={(e) => setValues({ ...values, [f.key]: e.target.value === "" ? undefined : Number(e.target.value) })}
                            inputMode="decimal"
                            className="w-full min-w-0 bg-transparent text-lg font-semibold outline-none"
                          />
                          <span className="text-[11px] text-muted">{f.unit}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl bg-paper p-4">
                  <p className="mb-2 text-sm font-semibold">{t("ค่าพื้นฐาน (จากกฎตายตัว)", "Baseline (fixed rules)")}</p>
                  <LevelBadge level={baseline.level} size="lg" />
                  <ul className="mt-2 space-y-0.5 text-sm text-muted">
                    {baseline.hits.map((h) => (
                      <li key={h.ruleId}>• {t(h.th, h.en)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 3 && report && (
          <div className="space-y-3 pt-2">
            <h2 className="text-xl font-semibold">{t("แผนดูแล 90 วัน", "90-day stabilisation plan")}</h2>
            <div className="rounded-2xl bg-paper p-4">
              <p className="mb-2 flex items-center justify-between text-sm font-semibold">
                {t("เป้าหมาย: ต่ำกว่า 130/80", "Target: under 130/80")} <SourceTag source={report.source} />
              </p>
              <ol className="list-decimal space-y-1 pl-5 text-[14px]">
                {report.plan.map((st, i) => (
                  <li key={i}>{t(st.th, st.en)}</li>
                ))}
              </ol>
            </div>
            <div className="rounded-2xl bg-paper p-4 text-sm">
              <p className="mb-1 font-semibold">{t("แม่ต้องยินยอมเอง (PDPA)", "Mum gives her own consent (PDPA)")}</p>
              <p className="mb-3 text-muted">
                {t(
                  "พยาบาลประไพส่งข้อความเสียงอธิบายให้แม่ใน LINE แม่กดยอมรับเอง ลบข้อมูลได้ทุกเมื่อ",
                  "Nurse Prapai explains it to Mum in a LINE voice note; Mum taps accept herself and can delete her data any time."
                )}
              </p>
              <button onClick={() => setConsented(true)} disabled={consented} className={`w-full rounded-full py-2.5 font-semibold ${consented ? "bg-ok-soft text-ok" : "border-2 border-indigo"}`}>
                {consented ? t("✓ แม่ยอมรับแล้ว", "✓ Mum accepted") : t("จำลอง: แม่กดยอมรับ", "Simulate: Mum accepts")}
              </button>
            </div>
          </div>
        )}
      </div>

      <footer className="space-y-2 border-t border-line bg-paper px-5 py-3">
        <div className="flex gap-2">
          {step > 1 && (
            <button onClick={() => setStep(step - 1)} className="rounded-full border border-line px-5 py-3">
              {t("ย้อนกลับ", "Back")}
            </button>
          )}
          {step < 3 ? (
            <button onClick={() => setStep(step + 1)} disabled={step === 2 && !report} className="flex-1 rounded-full bg-indigo py-3 font-semibold text-white disabled:opacity-40">
              {t("ต่อไป", "Next")}
            </button>
          ) : (
            <button onClick={finish} disabled={!consented} className="flex-1 rounded-full bg-indigo py-2 font-semibold leading-tight text-white disabled:opacity-40">
              {t("เริ่มแผน 90 วัน", "Start 90-day plan")}
              <span className="block text-[12px] font-normal text-white/80">
                ฿{cycle.price} · {t(cycle.priceNoteTh, cycle.priceNote)} · PromptPay
              </span>
            </button>
          )}
        </div>
        <Disclaimer />
      </footer>
    </div>
  );
}
