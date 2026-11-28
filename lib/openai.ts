// Small server-only helper for the OpenAI API (plain fetch, no SDK).
// Set OPENAI_API_KEY in .env.local (and in Vercel). Without it, every route answers from lib/demo-cache.ts.
import "server-only";

const BASE = "https://api.openai.com/v1";

export const MODELS = {
  vision: process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4.1-mini",
  text: process.env.OPENAI_MODEL || "gpt-4.1-mini",
  transcribe: process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe",
};

/** Live AI is used only when a key is set, DEMO_MODE isn't "true", and the request didn't ask for demo mode. */
export function liveAiEnabled(req: Request): boolean {
  if (!process.env.OPENAI_API_KEY) return false;
  if (process.env.DEMO_MODE === "true") return false;
  if (req.headers.get("x-demo-mode") === "1") return false;
  return true;
}

type Content =
  | string
  | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } })[];

/** Chat call that must return JSON matching `schema` (OpenAI structured outputs). */
export async function chatJson<T>(opts: {
  system: string;
  user: Content;
  schemaName: string;
  schema: Record<string, unknown>;
  model?: string;
  timeoutMs?: number;
}): Promise<T> {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 20000),
    body: JSON.stringify({
      model: opts.model ?? MODELS.text,
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: opts.schemaName, strict: true, schema: opts.schema },
      },
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI returned no content");
  return JSON.parse(text) as T;
}

/** Thai speech to text. */
export async function transcribe(file: Blob, filename: string): Promise<string> {
  const form = new FormData();
  form.append("file", file, filename);
  form.append("model", MODELS.transcribe);
  form.append("language", "th");
  const res = await fetch(`${BASE}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return String(data.text ?? "").trim();
}

/** Strict JSON schema helper: every property required, no extras. Use type: [x, "null"] for optional fields. */
export function objectSchema(properties: Record<string, unknown>) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

export function logAi(route: string, info: Record<string, unknown>) {
  // Every AI output is logged for audit (server logs / Vercel logs).
  console.log(JSON.stringify({ at: new Date().toISOString(), route, ...info }));
}
