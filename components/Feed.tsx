"use client";
// "Behind the scenes" for judges: shows which step was the AI, which was a fixed rule,
// and what each person did.
import { useEffect, useRef } from "react";
import { useAppState } from "@/lib/store";
import { fmtTime, useT } from "./ui";

const KIND = {
  parent: { th: "คน", en: "Person", cls: "bg-marigold-soft text-[#7a4a06]" },
  ai: { th: "AI", en: "AI", cls: "bg-indigo-soft text-indigo" },
  rule: { th: "กฎ", en: "Rule", cls: "bg-ok-soft text-ok" },
  action: { th: "ทำ", en: "Action", cls: "bg-mist-deep text-indigo" },
} as const;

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
    <section className="flex h-[760px] w-full flex-col rounded-3xl border border-line bg-paper/70 p-4">
      <h2 className="font-semibold">{t("เบื้องหลัง", "Behind the scenes")}</h2>
      <p className="mb-3 text-xs text-muted">{t("AI อ่านและอธิบาย · กฎตายตัวตัดสินระดับการแจ้งเตือน", "AI reads and explains. Fixed rules decide the alert level.")}</p>
      <ol ref={ref} className="scroll-thin flex-1 space-y-2 overflow-y-auto text-[13px]" aria-live="polite">
        {s.feed.length === 0 && (
          <li className="rounded-xl border border-dashed border-line p-3 text-muted">
            {t("เริ่มที่โทรศัพท์ของคุณต้นทางขวา: อัปโหลดผลตรวจของแม่", "Start on Ton's phone (right): upload mum's check-up")}
          </li>
        )}
        {s.feed.map((e) => (
          <li key={e.id} className="pop-in flex gap-2">
            <span className={`h-fit shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${KIND[e.kind].cls}`}>{t(KIND[e.kind].th, KIND[e.kind].en)}</span>
            <span className="leading-snug">
              {t(e.th, e.en)} <span className="text-[11px] text-muted">{fmtTime(e.timestamp, lang)}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
