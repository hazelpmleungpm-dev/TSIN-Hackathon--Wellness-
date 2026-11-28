// Check-up report image -> lab values + plain-Thai summary
import { chatJson, liveAiEnabled, logAi, MODELS, objectSchema } from "@/lib/openai";
import { DEMO_REPORT, DEMO_REPORT_DAD } from "@/lib/demo-cache";
import type { ReadReportResult } from "@/lib/types";

const num = (description: string) => ({ type: ["number", "null"], description });
const SCHEMA = objectSchema({
  values: objectSchema({
    sys: num("systolic BP mmHg"),
    dia: num("diastolic BP mmHg"),
    fastingGlucose: num("fasting blood sugar (FBS) mg/dL"),
    hba1c: num("HbA1c %"),
    ldl: num("LDL cholesterol mg/dL"),
    bmi: num("BMI kg/m2"),
    weightKg: num("weight kg"),
  }),
  summaryTh: { type: "string", description: "3-4 short sentences in plain, warm Thai for the adult child" },
  summaryEn: { type: "string", description: "the same summary in plain English" },
  plan: {
    type: "array",
    description: "a 90-day stabilisation plan: 4-6 short, concrete steps (target BP, medicine reminders at the printed times, Thai/Isan food swaps, home BP checks, activity, nurse follow-up). Never change doses.",
    items: objectSchema({ th: { type: "string" }, en: { type: "string" } }),
  },
});

export async function POST(req: Request) {
  const { image, demoId } = (await req.json()) as { image?: string; demoId?: string };

  if (liveAiEnabled(req) && image) {
    try {
      const out = await chatJson<Omit<ReadReportResult, "source">>({
        model: MODELS.vision,
        system:
          "You extract values from Thai health check-up reports and explain them in plain language for a busy adult child (not a doctor). Copy numbers exactly as printed; use null if a value is missing. Describe, don't diagnose; do not suggest changing medicine. Mention current medicines if printed.",
        user: [
          { type: "text", text: "Extract the lab values and write the summary." },
          { type: "image_url", image_url: { url: image, detail: "high" } },
        ],
        schemaName: "checkup_report",
        schema: SCHEMA,
        timeoutMs: 30000,
      });
      logAi("read-report", { demoId, out });
      const values = Object.fromEntries(Object.entries(out.values).filter(([, v]) => v != null));
      return Response.json({ ...out, values, source: "openai" } satisfies ReadReportResult);
    } catch (e) {
      logAi("read-report", { demoId, error: String(e) });
    }
  }
  if (demoId === "discharge-sheet-dad") return Response.json({ ...DEMO_REPORT_DAD, source: "demo-cache" } satisfies ReadReportResult);
  if (demoId === "discharge-sheet" || !image) return Response.json({ ...DEMO_REPORT, source: "demo-cache" } satisfies ReadReportResult);
  return Response.json({ error: "unreadable" }, { status: 422 });
}
