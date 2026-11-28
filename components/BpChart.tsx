"use client";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Reading } from "@/lib/types";
import { dayKey } from "@/lib/rules";
import { useT } from "./ui";

// Colours validated with the dataviz palette checker (colour-blind safe on white).
const SYS = "#3D55A8";
const DIA = "#C47A12";

export default function BpChart({ readings }: { readings: Reading[] }) {
  const { t, lang } = useT();
  // latest confirmed reading per day, last 7 days
  const byDay = new Map<string, Reading>();
  for (const r of readings.filter((r) => r.confirmed).sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
    byDay.set(dayKey(new Date(r.timestamp)), r);
  }
  const data = [...byDay.values()].slice(-7).map((r) => ({
    day: new Date(r.timestamp).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { weekday: "short" }),
    sys: r.sys,
    dia: r.dia,
  }));
  const last = data.at(-1);

  return (
    <figure>
      <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-semibold">{t("ความดัน 7 วัน", "Blood pressure, 7 days")}</span>
        <span className="flex gap-3 text-muted">
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-4 rounded" style={{ background: SYS }} />
            {t("ตัวบน", "Top (SYS)")}
          </span>
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-4 rounded" style={{ background: DIA }} />
            {t("ตัวล่าง", "Bottom (DIA)")}
          </span>
        </span>
      </figcaption>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 36, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="#eef0f4" vertical={false} />
            <ReferenceArea y1={60} y2={140} fill="#2f7d4f" fillOpacity={0.07} ifOverflow="hidden" />
            <ReferenceLine y={140} stroke="#2f7d4f" strokeDasharray="4 4" strokeOpacity={0.6} />
            <ReferenceLine y={90} stroke="#2f7d4f" strokeDasharray="2 4" strokeOpacity={0.5} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#5b6478" }} />
            <YAxis domain={[60, 190]} ticks={[90, 140, 160, 180]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6478" }} />
            <Tooltip
              contentStyle={{ borderRadius: 12, border: "1px solid #d5dbd2", fontSize: 13 }}
              formatter={(v, name) => [v, name === "sys" ? t("ตัวบน", "Top") : t("ตัวล่าง", "Bottom")]}
            />
            <Line type="monotone" dataKey="sys" stroke={SYS} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: SYS }} activeDot={{ r: 6 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="dia" stroke={DIA} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: DIA }} activeDot={{ r: 6 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-xs text-muted">
        {t("แถบเขียว = ช่วงเป้าหมาย (ตัวบนต่ำกว่า 140, ตัวล่างต่ำกว่า 90)", "Green band = target (top under 140, bottom under 90)")}
        {last ? ` · ${t("ล่าสุด", "Latest")} ${last.sys}/${last.dia}` : ""}
      </p>
    </figure>
  );
}
