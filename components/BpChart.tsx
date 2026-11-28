"use client";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CheckIn, Reading } from "@/lib/types";
import { dayKey } from "@/lib/rules";
import { useT } from "./ui";

// Colours validated with the dataviz palette checker (colour-blind safe on white).
const SYS = "#2D6E9E";
const DIA = "#B8732A";
const AXIS = { fontSize: 11, fill: "#55665f" };

function lastPerDay<T extends { timestamp: string }>(items: T[], n: number): T[] {
  const byDay = new Map<string, T>();
  for (const r of [...items].sort((a, b) => a.timestamp.localeCompare(b.timestamp))) byDay.set(dayKey(new Date(r.timestamp)), r);
  return [...byDay.values()].slice(-n);
}

export default function BpChart({ readings, target }: { readings: Reading[]; target?: { sys: number; dia: number } }) {
  const { t, lang } = useT();
  const data = lastPerDay(readings.filter((r) => r.confirmed), 8).map((r) => ({
    day: new Date(r.timestamp).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { weekday: "short" }),
    sys: r.sys,
    dia: r.dia,
  }));
  const goal = target ?? { sys: 140, dia: 90 };
  const last = data.at(-1);

  return (
    <figure>
      <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-semibold">{t("ความดันรายวัน", "Blood pressure, daily")}</span>
        <span className="flex gap-3 text-muted">
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-4 rounded" style={{ background: SYS }} />
            {t("ตัวบน", "Top")}
          </span>
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-4 rounded" style={{ background: DIA }} />
            {t("ตัวล่าง", "Bottom")}
          </span>
        </span>
      </figcaption>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 150 }}>
          <LineChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="#ece9dd" vertical={false} />
            <ReferenceArea y1={60} y2={goal.sys} fill="#2c7a58" fillOpacity={0.07} ifOverflow="hidden" />
            <ReferenceLine y={goal.sys} stroke="#2c7a58" strokeDasharray="4 4" strokeOpacity={0.6} />
            <ReferenceLine y={goal.dia} stroke="#2c7a58" strokeDasharray="2 4" strokeOpacity={0.5} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 12 }} />
            <YAxis domain={[60, 190]} ticks={[goal.dia, goal.sys, 160, 180]} tickLine={false} axisLine={false} tick={AXIS} />
            <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #dcd8c8", fontSize: 13 }} formatter={(v, name) => [v, name === "sys" ? t("ตัวบน", "Top") : t("ตัวล่าง", "Bottom")]} />
            <Line type="monotone" dataKey="sys" stroke={SYS} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: SYS }} activeDot={{ r: 6 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="dia" stroke={DIA} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: DIA }} activeDot={{ r: 6 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-xs text-muted">
        {t(`แถบเขียว = เป้าหมาย (ต่ำกว่า ${goal.sys}/${goal.dia})`, `Green band = target (under ${goal.sys}/${goal.dia})`)}
        {last ? ` · ${t("ล่าสุด", "Latest")} ${last.sys}/${last.dia}` : ""}
      </p>
    </figure>
  );
}

export function PainChart({ checkins }: { checkins: CheckIn[] }) {
  const { t, lang } = useT();
  const data = lastPerDay(checkins.filter((c) => c.pain != null), 8).map((c) => ({
    day: new Date(c.timestamp).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { weekday: "short" }),
    pain: c.pain,
  }));
  return (
    <figure>
      <figcaption className="mb-1 text-sm font-semibold">{t("คะแนนปวดเข่า (0-10)", "Knee pain score (0-10)")}</figcaption>
      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 150 }}>
          <LineChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -24 }}>
            <CartesianGrid stroke="#ece9dd" vertical={false} />
            <ReferenceArea y1={0} y2={3} fill="#2c7a58" fillOpacity={0.07} />
            <ReferenceLine y={7} stroke="#b83227" strokeDasharray="4 4" strokeOpacity={0.5} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 12 }} />
            <YAxis domain={[0, 10]} ticks={[0, 3, 7, 10]} tickLine={false} axisLine={false} tick={AXIS} />
            <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #dcd8c8", fontSize: 13 }} formatter={(v) => [`${v}/10`, t("ปวด", "Pain")]} />
            <Line type="monotone" dataKey="pain" stroke={SYS} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: SYS }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-xs text-muted">{t("เส้นแดง = ปวดมาก (7) · แถบเขียว = ปวดน้อย", "Red line = high pain (7) · green band = mild")}</p>
    </figure>
  );
}
