// Photo of a BP monitor -> { sys, dia, pulse }
import { chatJson, liveAiEnabled, logAi, MODELS, objectSchema } from "@/lib/openai";
import { DEMO_BP } from "@/lib/demo-cache";
import type { ReadBpResult } from "@/lib/types";

const SCHEMA = objectSchema({
  readable: { type: "boolean", description: "false if the display can't be read clearly" },
  sys: { type: "integer", description: "systolic mmHg (top number, SYS)" },
  dia: { type: "integer", description: "diastolic mmHg (DIA)" },
  pulse: { type: ["integer", "null"], description: "pulse per minute, null if not shown" },
});

const plausible = (r: { sys: number; dia: number }) => r.sys >= 60 && r.sys <= 260 && r.dia >= 30 && r.dia <= 160 && r.sys > r.dia;

export async function POST(req: Request) {
  const { image, demoId } = (await req.json()) as { image?: string; demoId?: string };
  const cached = demoId ? DEMO_BP[demoId] : undefined;

  if (liveAiEnabled(req) && image) {
    try {
      const out = await chatJson<{ readable: boolean; sys: number; dia: number; pulse: number | null }>({
        model: MODELS.vision,
        system:
          "You read numbers from photos of home blood pressure monitors. Return only what is shown on the display. Never guess: if the display is blurry, cut off or not a BP monitor, set readable=false.",
        user: [
          { type: "text", text: "Read SYS, DIA and PULSE from this blood pressure monitor display." },
          { type: "image_url", image_url: { url: image, detail: "high" } },
        ],
        schemaName: "bp_reading",
        schema: SCHEMA,
      });
      logAi("read-bp", { demoId, out });
      if (out.readable && plausible(out)) {
        return Response.json({ sys: out.sys, dia: out.dia, pulse: out.pulse, source: "openai" } satisfies ReadBpResult);
      }
      if (!cached) return Response.json({ error: "unreadable" }, { status: 422 });
    } catch (e) {
      logAi("read-bp", { demoId, error: String(e) });
    }
  }
  if (cached) return Response.json({ ...cached, source: "demo-cache" } satisfies ReadBpResult);
  return Response.json({ error: "unreadable" }, { status: 422 });
}
