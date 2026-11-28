"use client";
import type { Level } from "@/lib/types";
import { actions, useAppState } from "@/lib/store";

/** Pick Thai or English for the current language. */
export function useT() {
  const s = useAppState();
  const lang = s?.lang ?? "en";
  return { lang, t: (th: string, en: string) => (lang === "th" ? th : en) };
}

export const LEVEL_STYLE: Record<Level, { fg: string; bg: string; icon: string; th: string; en: string }> = {
  green: { fg: "text-ok", bg: "bg-ok-soft", icon: "✓", th: "ปกติดี", en: "All good" },
  yellow: { fg: "text-warn", bg: "bg-warn-soft", icon: "!", th: "เฝ้าระวัง", en: "Watch" },
  red: { fg: "text-bad", bg: "bg-bad-soft", icon: "▲", th: "ต้องดูแลวันนี้", en: "Act today" },
  emergency: { fg: "text-white", bg: "bg-sos", icon: "✚", th: "ฉุกเฉิน", en: "Emergency" },
};

/** Traffic light: colour is always paired with an icon and a word (colour-blind safe). */
export function LevelBadge({ level, size = "md" }: { level: Level; size?: "md" | "lg" }) {
  const { t } = useT();
  const s = LEVEL_STYLE[level];
  if (size === "lg") {
    return (
      <div className={`flex items-center gap-3 ${s.fg}`}>
        <span
          aria-hidden
          className={`level-pulse grid size-16 shrink-0 place-items-center rounded-full text-3xl font-bold ${s.bg} ring-4 ring-current/25`}
          key={level}
        >
          {s.icon}
        </span>
        <span className="text-2xl font-semibold leading-tight">{t(s.th, s.en)}</span>
      </div>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-semibold ${s.bg} ${s.fg}`}>
      <span aria-hidden>{s.icon}</span>
      {t(s.th, s.en)}
    </span>
  );
}

export function Disclaimer({ className = "" }: { className?: string }) {
  const { t } = useT();
  return (
    <p className={`text-center text-xs text-muted ${className}`}>
      {t("ช่วยคัดกรองเท่านั้น ไม่ใช่คำแนะนำทางการแพทย์ · ฉุกเฉินโทร 1669", "Screening support, not medical advice. Emergency: 1669.")}
    </p>
  );
}

export function SourceTag({ source }: { source: string }) {
  const { t } = useT();
  const label =
    source === "openai"
      ? t("AI อ่าน", "read by AI")
      : source === "demo-cache"
        ? t("คำตอบสำรองสำหรับเดโม", "cached demo answer")
        : t("กฎตายตัว (ไม่มี AI)", "fixed rules, no AI");
  return <span className="rounded bg-indigo-faint px-1.5 py-0.5 text-[11px] text-muted">{label}</span>;
}

export function DemoControls({ compact = false }: { compact?: boolean }) {
  const s = useAppState();
  if (!s) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <div className="flex overflow-hidden rounded-full border border-line bg-paper" role="group" aria-label="Language">
        {(["th", "en"] as const).map((l) => (
          <button
            key={l}
            onClick={() => actions.setLang(l)}
            aria-pressed={s.lang === l}
            className={`px-3 py-1 ${s.lang === l ? "bg-indigo text-white" : "text-indigo hover:bg-indigo-faint"}`}
          >
            {l === "th" ? "ไทย" : "English"}
          </button>
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line bg-paper px-3 py-1">
        <input type="checkbox" checked={s.forceDemo} onChange={(e) => actions.setForceDemo(e.target.checked)} className="accent-indigo" />
        {s.lang === "th" ? "ใช้คำตอบสำรอง (ออฟไลน์)" : "Offline demo answers"}
      </label>
      {!compact && (
        <button
          onClick={() => {
            if (confirm(s.lang === "th" ? "ล้างข้อมูลเดโมและเริ่มใหม่?" : "Reset the demo to the start?")) actions.reset();
          }}
          className="rounded-full border border-line bg-paper px-3 py-1 hover:bg-indigo-faint"
        >
          {s.lang === "th" ? "เริ่มเดโมใหม่" : "Reset demo"}
        </button>
      )}
    </div>
  );
}

export function PhoneFrame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-sm font-medium text-muted">{label}</p>
      <div className="relative h-[760px] w-[372px] shrink-0 overflow-hidden rounded-[44px] border-[10px] border-indigo bg-paper shadow-[0_24px_60px_-20px_rgba(43,58,103,0.45)]">
        <div className="absolute left-1/2 top-2 z-30 h-5 w-24 -translate-x-1/2 rounded-full bg-indigo" aria-hidden />
        <div className="h-full w-full">{children}</div>
      </div>
    </div>
  );
}

export function fmtTime(iso: string, lang: "th" | "en") {
  return new Date(iso).toLocaleTimeString(lang === "th" ? "th-TH" : "en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function fmtDay(iso: string, lang: "th" | "en") {
  return new Date(iso).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { weekday: "short", day: "numeric" });
}

/** Read a File or a URL into a data: URL (for sending images to the API). */
export async function toDataUrl(src: File | string): Promise<string> {
  const blob = typeof src === "string" ? await (await fetch(src)).blob() : src;
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
