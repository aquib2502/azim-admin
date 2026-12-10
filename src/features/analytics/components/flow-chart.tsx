"use client";

import { useId } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { count } from "../format";
import type { FlowRow } from "../flow";
import { dayLabel } from "../range";

const config: ChartConfig = { added: { label: "Added" }, removed: { label: "Removed" } };

export const when = (row: { from: string; to: string }) =>
  row.from === row.to ? dayLabel(row.from) : `${dayLabel(row.from)} to ${dayLabel(row.to)}`;

function Readout({ active, payload }: { active?: boolean; payload?: readonly { payload?: FlowRow }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium">{when(row)}</p>
      <p>Added {count(row.added)}</p>
      <p>Removed {count(Math.abs(row.removed))}</p>
    </div>
  );
}

/**
 * Added rises from the line in solid black, removed hangs below it hatched: the two differ by side
 * and by pattern, not only by shade.
 */
export function FlowChart({ rows }: { rows: FlowRow[] }) {
  const hatch = `hatch-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const data = rows.map((row) => ({ ...row, removed: -row.removed }));
  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full md:h-72">
      <BarChart data={data} stackOffset="sign" margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="20%">
        <defs>
          <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="4" fill="var(--background)" />
            <rect width="2" height="4" fill="var(--chart-1)" />
          </pattern>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis
          width={40}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
          tickFormatter={(value: number) => count(Math.abs(value))}
        />
        <Tooltip content={<Readout />} isAnimationActive={false} />
        <Bar dataKey="added" stackId="flow" fill="var(--chart-1)" maxBarSize={24} isAnimationActive={false} />
        <Bar
          dataKey="removed"
          stackId="flow"
          fill={`url(#${hatch})`}
          stroke="var(--chart-1)"
          strokeWidth={1}
          maxBarSize={24}
          isAnimationActive={false}
        />
        <ReferenceLine y={0} stroke="var(--chart-2)" />
      </BarChart>
    </ChartContainer>
  );
}
