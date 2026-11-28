// Alert + recent history -> plain-Thai advice plan for the family caregiver.
// The alert LEVEL comes from lib/rules.ts; the AI only explains and suggests next steps.
import { chatJson, liveAiEnabled, logAi, objectSchema } from "@/lib/openai";
import { demoAdvice } from "@/lib/demo-cache";
import type { AdvicePlan, CheckIn, Level, Reading, RuleHit } from "@/lib/types";

const SCHEMA = objectSchema({
  headlineTh: { type: "string" },
  headlineEn: { type: "string" },
  steps: {
    type: "array",
    items: objectSchema({ th: { type: "string" }, en: { type: "string" } }),
  },
});

export async function POST(req: Request) {
  const body = (await req.json()) as {
    level: Level;
    hits: RuleHit[];
    readings: Reading[];
    checkins: CheckIn[];
    parent: { age: number; conditions: string[]; meds: { name: string }[]; province: string };
  };

  if (liveAiEnabled(req) && body.level !== "emergency") {
    try {
      const out = await chatJson<Omit<AdvicePlan, "source">>({
        system: [
          "You help a Thai adult child who lives far from their older parent decide what to do after an alert.",
          "The alert level was set by fixed clinical rules; do not change or second-guess it.",
          "Write a short headline and 3-5 concrete steps, each one sentence, in warm plain Thai plus an English translation.",
          "Include Thai/Isan food swaps where relevant (e.g. less fish sauce, pla ra, MSG). Never change or name new doses; say a doctor reviews medicine.",
          "Always include: if chest pain, slurred speech, one-sided weakness, fainting or a fall, call 1669.",
          "This is advice, not a diagnosis.",
        ].join(" "),
        user: JSON.stringify({
          alertLevel: body.level,
          rulesThatFired: body.hits.map((h) => h.en),
          parent: body.parent,
          last7Readings: body.readings.slice(-7).map((r) => ({ at: r.timestamp, sys: r.sys, dia: r.dia, pulse: r.pulse })),
          last5CheckIns: body.checkins.slice(-5).map((c) => ({ at: c.timestamp, said: c.transcript, symptoms: c.symptoms, tookMeds: c.tookMeds })),
        }),
        schemaName: "advice_plan",
        schema: SCHEMA,
        timeoutMs: 25000,
      });
      logAi("advice", { level: body.level, out });
      return Response.json({ ...out, source: "openai" } satisfies AdvicePlan);
    } catch (e) {
      logAi("advice", { level: body.level, error: String(e) });
    }
  }
  // Emergencies never go to the AI: fixed script only.
  return Response.json({ ...demoAdvice(body.level), source: "demo-cache" } satisfies AdvicePlan);
}
