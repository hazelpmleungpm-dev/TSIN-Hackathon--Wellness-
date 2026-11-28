"use client";
// Split-screen demo: parent's LINE chat (left), care team + revenue + feed (middle),
// payer's dashboard (right). Actions on either side change the other.
import Link from "next/link";
import ParentChat from "@/components/ParentChat";
import CaregiverApp from "@/components/CaregiverApp";
import Feed, { CareTeam, Revenue } from "@/components/Feed";
import { Devices, ScenarioTabs, StepGuide } from "@/components/Stage";
import { DemoControls, Disclaimer, PhoneFrame, useT } from "@/components/ui";
import { useAppState } from "@/lib/store";
import { SCENARIOS } from "@/lib/scenarios";

export default function DemoPage() {
  const { t } = useT();
  const s = useAppState();
  const sc = s ? SCENARIOS[s.scenario] : null;
  return (
    <main className="mx-auto flex min-h-screen max-w-[1320px] flex-col gap-4 px-6 py-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            ห่วงใย <span className="font-normal text-muted">Huang Yai</span>
          </h1>
          <p className="text-muted">{t("ดูแลพ่อแม่ทุกวัน แม้อยู่ห่างกัน 500 กม.", "Your parents' health, watched over every day, even from 500 km away")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ScenarioTabs />
          <DemoControls />
        </div>
      </header>

      <StepGuide />

      <div className="grid items-start justify-center gap-5 lg:grid-cols-[auto_minmax(250px,330px)_auto]">
        <div className="flex flex-col items-center gap-3">
          <PhoneFrame label={sc && s ? t(`${s.parent.titleTh}${s.parent.nameTh}, ${s.parent.age} ปี, ${s.parent.provinceTh} (LINE)`, `${s.parent.title === "Mum" ? "Mae" : "Por"} ${s.parent.name}, ${s.parent.age}, ${s.parent.province} (LINE)`) : ""}>
            <ParentChat />
          </PhoneFrame>
          <Devices />
        </div>
        <div className="flex h-[790px] flex-col gap-3 pt-7">
          <CareTeam />
          <Revenue />
          <Feed />
        </div>
        <PhoneFrame label={s ? t(`คุณ${s.payer.nameTh}, ${s.payer.age} ปี, ${s.payer.cityTh}`, `${s.payer.name}, ${s.payer.relation}, ${s.payer.age}, ${s.payer.city} (${s.payer.job})`) : ""}>
          <CaregiverApp />
        </PhoneFrame>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <Disclaimer />
        <span className="flex gap-3">
          {t("เปิดแยกจอ:", "Open separately:")}
          <Link className="underline" href="/parent">/parent</Link>
          <Link className="underline" href="/dashboard">/dashboard</Link>
        </span>
      </footer>
    </main>
  );
}
