"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTranslation } from "@/providers/LanguageProvider";
import { useLanguage } from "@/providers/LanguageProvider";
import { formatDate } from "@/utils";
import { formatDuration } from "@/utils/worklog";
import type { DashboardStats } from "@/types";
const tooltipStyle = {
  backgroundColor: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: 6,
  fontSize: 12,
};
export function ProgressChart({
  data,
  label = "dashboard.progress",
}: {
  data: DashboardStats["progress"]["series"];
  label?: string;
}) {
  const t = useTranslation();
  return (
    <div className="h-60" role="img" aria-label={`${t(label)} · ${t("dashboard.progressHistory")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDate}
            tick={{ fontSize: 11 }}
            minTickGap={40}
          />
          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(value) => formatDate(String(value))}
            formatter={(value) => [`${Number(value).toFixed(1)}%`, t(label)]}
          />
          <Line
            dataKey="percentage"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={false}
            type="stepAfter"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
export function TimeChart({ data }: { data: DashboardStats["time"]["daily"] }) {
  const t = useTranslation(),
    { language } = useLanguage();
  return (
    <div
      className="h-56 text-emerald-600 dark:text-emerald-400"
      role="img"
      aria-label={t("dashboard.loggedTime")}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDate}
            tick={{ fontSize: 11 }}
            minTickGap={40}
          />
          <YAxis
            tick={{ fontSize: 11 }}
            tickFormatter={(minutes) => `${Math.round(Number(minutes) / 60)}h`}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: "var(--color-emerald-500)", fillOpacity: 0.08 }}
            labelFormatter={(value) => formatDate(String(value))}
            formatter={(value) => [
              formatDuration(Number(value), language),
              t("dashboard.loggedTime"),
            ]}
          />
          <Bar dataKey="minutes" fill="currentColor" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
