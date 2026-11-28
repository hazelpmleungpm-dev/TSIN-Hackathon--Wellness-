// Voice note or text -> transcript -> { mood, symptoms[], tookMeds }
// Red-flag words are ALSO matched by fixed keywords (lib/symptoms.ts), so the
// emergency rule never depends on the AI noticing them.
import { chatJson, liveAiEnabled, logAi, objectSchema, transcribe } from "@/lib/openai";
import { DEMO_CHECKIN } from "@/lib/demo-cache";
import { matchMood, matchSymptoms, matchTookMeds } from "@/lib/symptoms";
import type { CheckinResult, Mood, SymptomCode } from "@/lib/types";

const CODES: SymptomCode[] = [
  "dizziness", "headache", "poor_sleep", "pain", "blurred_vision", "shortness_of_breath",
  "chest_pain", "slurred_speech", "one_sided_weakness", "fall", "fainting",
];

const SCHEMA = objectSchema({
  transcriptEn: { type: "string", description: "plain English translation of the check-in" },
  pain: { type: ["integer", "null"], description: "pain score 0-10 if they describe how much something hurts, else null" },
  mood: { type: ["string", "null"], enum: ["good", "ok", "bad", null] },
  symptoms: { type: "array", items: { type: "string", enum: CODES } },
  tookMeds: { type: ["boolean", "null"], description: "true if they said they took today's medicine, false if not, null if not mentioned" },
});

function rulesOnly(transcript: string): Omit<CheckinResult, "source"> {
  const symptoms = matchSymptoms(transcript);
  return { transcript, symptoms, mood: matchMood(transcript, symptoms), tookMeds: matchTookMeds(transcript) };
}

export async function POST(req: Request) {
  const form = await req.formData();
  const audio = form.get("audio");
  const demoId = (form.get("demoId") as string | null) ?? undefined;
  let transcript = ((form.get("text") as string | null) ?? "").trim();
  const live = liveAiEnabled(req);
  const cached = demoId ? DEMO_CHECKIN[demoId] : undefined;

  // 1. Speech to text
  if (!transcript && audio instanceof Blob) {
    if (live) {
      try {
        transcript = await transcribe(audio, (audio as File).name || "voice.webm");
        logAi("checkin/transcribe", { demoId, transcript });
      } catch (e) {
        logAi("checkin/transcribe", { demoId, error: String(e) });
      }
    }
    if (!transcript && cached) return Response.json({ ...cached, source: "demo-cache" } satisfies CheckinResult);
    if (!transcript) return Response.json({ error: "no-transcript" }, { status: 422 });
  }
  if (!transcript) return Response.json({ error: "empty" }, { status: 400 });

  // 2. Fixed keyword safety net (always runs)
  const safety = rulesOnly(transcript);

  // 3. AI extraction
  if (live) {
    try {
      const out = await chatJson<{ transcriptEn: string; pain: number | null; mood: Mood | null; symptoms: SymptomCode[]; tookMeds: boolean | null }>({
        system:
          "You read a short daily check-in from an older Thai parent (may be Isan dialect) and fill in structured fields. Only include symptoms they actually mention. Do not give advice.",
        user: `Check-in: """${transcript}"""`,
        schemaName: "checkin",
        schema: SCHEMA,
      });
      logAi("checkin/extract", { transcript, out });
      const symptoms = [...new Set([...out.symptoms, ...safety.symptoms])];
      return Response.json({
        transcript,
        transcriptEn: out.transcriptEn,
        pain: out.pain,
        mood: out.mood ?? safety.mood,
        symptoms,
        tookMeds: out.tookMeds ?? safety.tookMeds,
        source: "openai",
      } satisfies CheckinResult);
    } catch (e) {
      logAi("checkin/extract", { transcript, error: String(e) });
    }
  }
  if (cached && cached.transcript === transcript) return Response.json({ ...cached, source: "demo-cache" } satisfies CheckinResult);
  return Response.json({ ...safety, source: "rules-fallback" } satisfies CheckinResult);
}
