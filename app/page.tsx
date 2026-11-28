"use client";
// Split-screen demo: parent's LINE-style chat (left), behind-the-scenes feed (middle),
// family caregiver's dashboard (right). Judges see cause and effect live.
import Link from "next/link";
import ParentChat from "@/components/ParentChat";
import CaregiverApp from "@/components/CaregiverApp";
import Feed from "@/components/Feed";
import { DemoControls, Disclaimer, PhoneFrame, useT } from "@/components/ui";

export default function DemoPage() {
  const { t } = useT();
  return (
    <main className="mx-auto flex min-h-screen max-w-[1320px] flex-col gap-5 px-6 py-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            ห่วงใย <span className="font-normal text-muted">Huang Yai</span>
          </h1>
          <p className="mt-1 max-w-xl text-muted">
            {t(
              "ดูแลสุขภาพพ่อแม่ทุกวัน แม้อยู่ห่างกัน 500 กม. แม่ใช้แค่ LINE ลูกเห็นทุกอย่างในที่เดียว",
              "Your parents' health, watched over every day, even when you live 500 km away. Mum only uses LINE; you see it all in one place."
            )}
          </p>
        </div>
        <DemoControls />
      </header>

      <div className="grid items-start justify-center gap-6 lg:grid-cols-[auto_minmax(240px,320px)_auto]">
        <PhoneFrame label={t("แม่สมศรี, 68 ปี, ขอนแก่น (LINE)", "Mae Somsri, 68, Khon Kaen (LINE)")}>
          <ParentChat />
        </PhoneFrame>
        <div className="flex flex-col gap-2 pt-7">
          <Feed />
        </div>
        <PhoneFrame label={t("คุณต้น ลูกชาย, 38 ปี, กรุงเทพฯ", "Ton, her son, 38, Bangkok")}>
          <CaregiverApp />
        </PhoneFrame>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <Disclaimer />
        <span className="flex gap-3">
          {t("เปิดแยกจอ:", "Open separately:")}
          <Link className="underline" href="/parent">/parent</Link>
          <Link className="underline" href="/dashboard">/dashboard</Link>
          <Link className="underline" href="/onboarding">/onboarding</Link>
        </span>
      </footer>
    </main>
  );
}
