"use client";

import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { count } from "../format";
import type { FlowRow } from "../flow";
import { dayLabel } from "../range";

const config: ChartConfig = { added: { label: "Came in" }, removed: { label: "Went out" } };

export const when = (row: { from: string; to: string }) =>
  row.from === row.to ? dayLabel(row.from) : `${dayLabel(row.from)} to ${dayLabel(row.to)}`;

function Readout({ active, payload }: { active?: boolean; payload?: readonly { payload?: FlowRow }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium">{when(row)}</p>
      <p>Came in {count(row.added)}</p>
      <p>Went out {count(row.removed)}</p>
    </div>
  );
}

/** Came in is a solid line, went out a dashed one: the two differ by pattern, not only by shade. */
export function FlowChart({ rows }: { rows: FlowRow[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full md:h-72">
      <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis
          width={40}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
          tickFormatter={(value: number) => count(value)}
        />
        <Tooltip content={<Readout />} isAnimationActive={false} />
        {/* Straight from day to day: a curve would dip below zero and show stock that never moved. */}
        <Line dataKey="added" stroke="var(--chart-1)" strokeWidth={2.5} dot={{ r: 2.5, fill: "var(--chart-1)" }} isAnimationActive={false} />
        <Line
          dataKey="removed"
          stroke="var(--chart-3)"
          strokeWidth={2.5}
          strokeDasharray="6 4"
          dot={{ r: 2.5, fill: "var(--background)", strokeDasharray: "0" }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
