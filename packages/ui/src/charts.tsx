import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

/** Validated categorical palette (brand-first; AA against both surfaces). */
export const SERIES = [
  '#F47B20',
  '#2563EB',
  '#16A34A',
  '#9333EA',
  '#0891B2',
  '#DB2777',
  '#CA8A04',
  '#14213D',
];

const axis = {
  stroke: 'var(--text-muted)',
  fontSize: 12,
  tickLine: false,
  axisLine: false,
} as const;
const tooltipStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text)',
  fontSize: 12,
};

export function TrendChart({
  data,
  x,
  series,
  height = 240,
  unit,
}: {
  data: Record<string, unknown>[];
  x: string;
  series: { key: string; label: string }[];
  height?: number;
  unit?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey={x} {...axis} />
        <YAxis {...axis} unit={unit} />
        <Tooltip contentStyle={tooltipStyle} />
        {series.map((s, i) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={SERIES[i % SERIES.length]}
            fill={SERIES[i % SERIES.length]}
            fillOpacity={0.12}
            strokeWidth={2}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarsChart({
  data,
  x,
  series,
  height = 240,
  stacked,
  unit,
}: {
  data: Record<string, unknown>[];
  x: string;
  series: { key: string; label: string }[];
  height?: number;
  stacked?: boolean;
  unit?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey={x} {...axis} />
        <YAxis {...axis} unit={unit} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} />
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={SERIES[i % SERIES.length]}
            radius={[4, 4, 0, 0]}
            stackId={stacked ? 's' : undefined}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({
  data,
  height = 220,
}: {
  data: { name: string; value: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Tooltip contentStyle={tooltipStyle} />
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius="60%"
          outerRadius="85%"
          paddingAngle={2}
          stroke="none"
        >
          {data.map((_, i) => (
            <Cell key={i} fill={SERIES[i % SERIES.length]} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
