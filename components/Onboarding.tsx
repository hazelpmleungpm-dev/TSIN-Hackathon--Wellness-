"use client";
// 3-step caregiver onboarding, under 2 minutes: add parent → photo of check-up → invite parent.
import { useRef, useState } from "react";
import { actions, apiFetch, useAppState } from "@/lib/store";
import { evaluateBaseline } from "@/lib/rules";
import type { LabValues, ReadReportResult } from "@/lib/types";
import { Disclaimer, LevelBadge, SourceTag, toDataUrl, useT } from "./ui";

const CONDITIONS = [
  { id: "hypertension", th: "ความดัน", en: "High BP" },
  { id: "diabetes", th: "เบาหวาน", en: "Diabetes" },
  { id: "cholesterol", th: "ไขมันสูง", en: "Cholesterol" },
  { id: "kidney", th: "โรคไต", en: "Kidney" },
];

const FIELDS: { key: keyof LabValues; th: string; en: string; unit: string }[] = [
  { key: "sys", th: "ความดันตัวบน", en: "BP top", unit: "mmHg" },
  { key: "dia", th: "ความดันตัวล่าง", en: "BP bottom", unit: "mmHg" },
  { key: "fastingGlucose", th: "น้ำตาลขณะอดอาหาร", en: "Fasting sugar", unit: "mg/dL" },
  { key: "hba1c", th: "น้ำตาลสะสม", en: "HbA1c", unit: "%" },
  { key: "ldl", th: "ไขมัน LDL", en: "LDL", unit: "mg/dL" },
  { key: "bmi", th: "ดัชนีมวลกาย", en: "BMI", unit: "" },
];

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const s = useAppState();
  const { t } = useT();
  const [step, setStep] = useState(1);
  const [name, setName] = useState(s?.parent.name ?? "สมศรี");
  const [age, setAge] = useState(String(s?.parent.age ?? 68));
  const [conds, setConds] = useState<string[]>(s?.parent.conditions ?? ["hypertension"]);
  const [report, setReport] = useState<ReadReportResult | null>(null);
  const [values, setValues] = useState<LabValues>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consented, setConsented] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function readReport(src: string, file?: File, demoId?: string) {
    setLoading(true);
    setError(null);
    actions.feed("parent", "คุณต้นอัปโหลดผลตรวจสุขภาพของแม่", "Ton uploaded mum's check-up report");
    try {
      const image = await toDataUrl(file ?? src);
      const res = await apiFetch("/api/read-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, demoId }),
      });
      if (!res.ok) throw new Error();
      const out = (await res.json()) as ReadReportResult;
      setReport(out);
      setValues(out.values);
      actions.feed("ai", "AI อ่านผลตรวจและเขียนสรุปภาษาไทย", `AI read the report and wrote a plain-Thai summary (${out.source})`);
    } catch {
      setError(t("อ่านรูปนี้ไม่ได้ ลองรูปที่ชัดขึ้น หรือใช้ผลตรวจตัวอย่าง", "Couldn't read this image. Try a clearer photo or the demo report."));
    } finally {
      setLoading(false);
    }
  }

  const baseline = evaluateBaseline(values);

  function finish() {
    if (!report) return;
    actions.setParent({
      name,
      age: Number(age) || 68,
      conditions: conds,
      invited: true,
      baseline: { level: baseline.level, values, summaryTh: report.summaryTh, summaryEn: report.summaryEn, reasons: baseline.hits, source: report.source },
    });
    actions.feed("rule", `ค่าพื้นฐานจากกฎ: ${baseline.level.toUpperCase()}`, `Baseline from fixed rules: ${baseline.level.toUpperCase()}`);
    actions.feed("action", "แม่กดยอมรับการแชร์ข้อมูลสุขภาพ (PDPA) ใน LINE", "Mum accepted the health-data consent (PDPA) in LINE");
    onDone();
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
            <label className="block">
              <span className="text-sm text-muted">{t("ชื่อเล่นที่เรียก", "What you call them")}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-lg" />
            </label>
            <label className="block">
              <span className="text-sm text-muted">{t("อายุ", "Age")}</span>
              <input value={age} onChange={(e) => setAge(e.target.value)} inputMode="numeric" className="mt-1 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-lg" />
            </label>
            <fieldset>
              <legend className="mb-2 text-sm text-muted">{t("โรคประจำตัว", "Conditions")}</legend>
              <div className="flex flex-wrap gap-2">
                {CONDITIONS.map((c) => {
                  const on = conds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() => setConds(on ? conds.filter((x) => x !== c.id) : [...conds, c.id])}
                      aria-pressed={on}
                      className={`rounded-full border-2 px-4 py-2 ${on ? "border-indigo bg-indigo text-white" : "border-line bg-paper"}`}
                    >
                      {t(c.th, c.en)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 pt-2">
            <h2 className="text-xl font-semibold">{t("ถ่ายรูปผลตรวจสุขภาพ", "Photograph the check-up report")}</h2>
            {!report && (
              <>
                <button
                  onClick={() => readReport("/demo/checkup-report.jpg", undefined, "checkup-report")}
                  disabled={loading}
                  className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-indigo/40 bg-paper p-3 text-left hover:border-marigold"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/demo/checkup-report.jpg" alt="" className="h-20 w-16 rounded object-cover object-top" />
                  <span>
                    <span className="block font-semibold">{t("ใช้ผลตรวจตัวอย่างของแม่", "Use mum's demo report")}</span>
                    <span className="text-sm text-muted">checkup-report.jpg</span>
                  </span>
                </button>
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
                {loading && <p className="text-muted">{t("AI กำลังอ่านผลตรวจ…", "AI is reading the report…")}</p>}
                {error && <p className="text-bad">{error}</p>}
              </>
            )}
            {report && (
              <div className="pop-in space-y-3">
                <div className="rounded-3xl bg-paper p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold">{t("สรุปจาก AI", "AI summary")}</p>
                    <SourceTag source={report.source} />
                  </div>
                  <p className="text-[15px] leading-relaxed">{t(report.summaryTh, report.summaryEn)}</p>
                </div>
                <div className="rounded-3xl bg-paper p-4">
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
                <div className="rounded-3xl bg-paper p-4">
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

        {step === 3 && (
          <div className="space-y-4 pt-2">
            <h2 className="text-xl font-semibold">{t(`ชวนแม่${name}เข้า LINE`, `Invite mum on LINE`)}</h2>
            <div className="flex items-center gap-4 rounded-3xl bg-paper p-4">
              <FakeQr />
              <p className="text-sm text-muted">{t("ให้แม่สแกน หรือส่งลิงก์ทาง LINE แม่ไม่ต้องลงแอปใหม่", "Mum scans this or taps the LINE link. No new app to install.")}</p>
            </div>
            <div className="rounded-3xl bg-paper p-4 text-sm">
              <p className="mb-2 font-semibold">{t("แม่ต้องยินยอมเอง (PDPA)", "Mum gives her own consent (PDPA)")}</p>
              <p className="mb-3 text-muted">
                {t(
                  "ข้อความที่แม่จะเห็น: \"ห่วงใยจะเก็บค่าความดันและข้อความของคุณแม่ และแชร์ให้คุณต้นกับ อสม. ในพื้นที่เท่านั้น ลบได้ทุกเมื่อ\"",
                  "Mum sees: \"Huang Yai will keep your BP readings and messages and share them only with Ton and your local carer. You can delete them any time.\""
                )}
              </p>
              <button
                onClick={() => setConsented(true)}
                disabled={consented}
                className={`w-full rounded-full py-2.5 font-semibold ${consented ? "bg-ok-soft text-ok" : "border-2 border-indigo"}`}
              >
                {consented ? t("✓ แม่ยอมรับแล้ว", "✓ Mum accepted") : t("จำลอง: แม่กดยอมรับ", "Simulate: mum accepts")}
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
            <button
              onClick={() => setStep(step + 1)}
              disabled={step === 2 && !report}
              className="flex-1 rounded-full bg-indigo py-3 font-semibold text-white disabled:opacity-40"
            >
              {t("ต่อไป", "Next")}
            </button>
          ) : (
            <button onClick={finish} disabled={!consented} className="flex-1 rounded-full bg-indigo py-3 font-semibold text-white disabled:opacity-40">
              {t("ไปหน้าหลัก", "Go to dashboard")}
            </button>
          )}
        </div>
        <Disclaimer />
      </footer>
    </div>
  );
}

function FakeQr() {
  // decorative placeholder, not a real code
  const cells = Array.from({ length: 121 }, (_, i) => ((i * 7919) % 13 < 6 ? 1 : 0));
  return (
    <svg viewBox="0 0 11 11" className="size-24 shrink-0 rounded-lg bg-white p-1" aria-label="QR (demo)">
      {cells.map((c, i) => (c ? <rect key={i} x={i % 11} y={Math.floor(i / 11)} width="1" height="1" fill="#2b3a67" /> : null))}
      {[
        [0, 0],
        [8, 0],
        [0, 8],
      ].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <rect x={x} y={y} width="3" height="3" fill="#2b3a67" />
          <rect x={x + 0.6} y={y + 0.6} width="1.8" height="1.8" fill="#fff" />
          <rect x={x + 1} y={y + 1} width="1" height="1" fill="#2b3a67" />
        </g>
      ))}
    </svg>
  );
}
