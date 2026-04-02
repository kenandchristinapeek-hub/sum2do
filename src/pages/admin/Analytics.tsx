import { useEffect, useState } from "react";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, eachDayOfInterval, subMonths, startOfMonth, endOfMonth, eachMonthOfInterval } from "date-fns";

const COLORS = ["#D4FF00", "#A78BFA", "#4ECDC4", "#FF6B6B", "#F97316", "#06B6D4", "#84CC16", "#F59E0B"];

function groupByDay(rows: { created_at: string }[], days: number) {
  const now = new Date();
  const start = subDays(now, days - 1);
  const dayMap = new Map<string, number>();
  eachDayOfInterval({ start, end: now }).forEach((d) => dayMap.set(format(d, "MMM d"), 0));
  rows.forEach((r) => {
    const key = format(new Date(r.created_at), "MMM d");
    if (dayMap.has(key)) dayMap.set(key, (dayMap.get(key) || 0) + 1);
  });
  return Array.from(dayMap.entries()).map(([date, count]) => ({ date, count }));
}

function groupByMonth(rows: { created_at: string }[], months: number) {
  const now = new Date();
  const start = subMonths(now, months - 1);
  const monthMap = new Map<string, number>();
  eachMonthOfInterval({ start: startOfMonth(start), end: endOfMonth(now) }).forEach((d) =>
    monthMap.set(format(d, "MMM yy"), 0)
  );
  rows.forEach((r) => {
    const key = format(new Date(r.created_at), "MMM yy");
    if (monthMap.has(key)) monthMap.set(key, (monthMap.get(key) || 0) + 1);
  });
  return Array.from(monthMap.entries()).map(([date, count]) => ({ date, count }));
}

interface SummaryCard { label: string; value: string | number; sub?: string }

function Card({ label, value, sub }: SummaryCard) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-1">
      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="text-3xl font-black font-mono text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default function Analytics() {
  const [loading, setLoading] = useState(true);
  const [userGrowthDaily, setUserGrowthDaily] = useState<any[]>([]);
  const [userGrowthMonthly, setUserGrowthMonthly] = useState<any[]>([]);
  const [meetupTrendDaily, setMeetupTrendDaily] = useState<any[]>([]);
  const [activityPie, setActivityPie] = useState<any[]>([]);
  const [reportTrend, setReportTrend] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    totalUsers: 0, totalMeetups: 0, totalReports: 0,
    avgMeetupsPerUser: "0", retentionRate: "—",
    totalMessages: 0, totalPins: 0,
  });
  const [range, setRange] = useState<"30d" | "90d">("30d");

  useEffect(() => { fetchAll(); }, [range]);

  const fetchAll = async () => {
    setLoading(true);
    const days = range === "30d" ? 30 : 90;
    const rangeStart = subDays(new Date(), days - 1).toISOString();
    const monthsBack = range === "30d" ? 6 : 12;

    const [
      { count: totalUsers },
      { count: totalMeetups },
      { count: totalReports },
      { count: totalMessages },
      { count: totalPins },
      { data: recentUsers },
      { data: allUsersForMonth },
      { data: recentMeetups },
      { data: recentReports },
      { data: meetupsWithActivity },
    ] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("meetups").select("id", { count: "exact", head: true }),
      supabase.from("reports").select("id", { count: "exact", head: true }),
      supabase.from("messages").select("id", { count: "exact", head: true }),
      supabase.from("map_pins").select("id", { count: "exact", head: true }).eq("is_active", true).eq("is_approved", true),
      supabase.from("profiles").select("created_at").gte("created_at", rangeStart),
      supabase.from("profiles").select("created_at").gte("created_at", subMonths(new Date(), monthsBack).toISOString()),
      supabase.from("meetups").select("created_at").gte("created_at", rangeStart),
      supabase.from("reports").select("created_at").gte("created_at", rangeStart),
      supabase.from("meetups").select("activity_id, activities(name)").eq("is_active", true).limit(1000),
    ]);

    setUserGrowthDaily(groupByDay(recentUsers || [], days));
    setUserGrowthMonthly(groupByMonth(allUsersForMonth || [], monthsBack));
    setMeetupTrendDaily(groupByDay(recentMeetups || [], days));
    setReportTrend(groupByDay(recentReports || [], days));

    // Activity distribution pie
    const actMap = new Map<string, number>();
    (meetupsWithActivity || []).forEach((m: any) => {
      const name = m.activities?.name || "Unknown";
      actMap.set(name, (actMap.get(name) || 0) + 1);
    });
    const pie = Array.from(actMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value]) => ({ name, value }));
    setActivityPie(pie);

    const tu = totalUsers || 0;
    const tm = totalMeetups || 0;
    setSummary({
      totalUsers: tu,
      totalMeetups: tm,
      totalReports: totalReports || 0,
      totalMessages: totalMessages || 0,
      totalPins: totalPins || 0,
      avgMeetupsPerUser: tu > 0 ? (tm / tu).toFixed(2) : "0",
      retentionRate: "—",
    });
    setLoading(false);
  };

  const tooltipStyle = { background: "#1a1a1a", border: "1px solid #333", borderRadius: 8, fontSize: 12 };
  const labelStyle = { color: "#fff" };
  const tickStyle = { fontSize: 10, fill: "#666" };

  return (
    <div className="p-6 space-y-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tighter text-foreground">ANALYTICS</h1>
          <p className="text-sm text-muted-foreground mt-1">Platform metrics overview</p>
        </div>
        <div className="flex gap-2">
          {(["30d", "90d"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${range === r ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground hover:text-foreground"}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card label="Total Users" value={summary.totalUsers.toLocaleString()} />
        <Card label="Total Meetups" value={summary.totalMeetups.toLocaleString()} />
        <Card label="Total Messages" value={summary.totalMessages.toLocaleString()} />
        <Card label="Approved Pins" value={summary.totalPins.toLocaleString()} />
        <Card label="Total Reports" value={summary.totalReports.toLocaleString()} />
        <Card label="Avg Meetups / User" value={summary.avgMeetupsPerUser} />
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* User growth daily */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">New Users · {range}</p>
          {loading ? <div className="h-44 bg-secondary/40 rounded animate-pulse" /> : (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={userGrowthDaily}>
                <XAxis dataKey="date" tick={tickStyle} tickLine={false} axisLine={false} interval={range === "30d" ? 6 : 14} />
                <YAxis tick={tickStyle} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={labelStyle} />
                <Line type="monotone" dataKey="count" stroke="#D4FF00" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* User growth monthly */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">New Users · Monthly</p>
          {loading ? <div className="h-44 bg-secondary/40 rounded animate-pulse" /> : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={userGrowthMonthly}>
                <XAxis dataKey="date" tick={tickStyle} tickLine={false} axisLine={false} />
                <YAxis tick={tickStyle} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={labelStyle} />
                <Bar dataKey="count" fill="#D4FF00" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Meetup trend */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Meetups Created · {range}</p>
          {loading ? <div className="h-44 bg-secondary/40 rounded animate-pulse" /> : (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={meetupTrendDaily}>
                <XAxis dataKey="date" tick={tickStyle} tickLine={false} axisLine={false} interval={range === "30d" ? 6 : 14} />
                <YAxis tick={tickStyle} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={labelStyle} />
                <Line type="monotone" dataKey="count" stroke="#A78BFA" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Report trend */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Reports Filed · {range}</p>
          {loading ? <div className="h-44 bg-secondary/40 rounded animate-pulse" /> : (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={reportTrend}>
                <XAxis dataKey="date" tick={tickStyle} tickLine={false} axisLine={false} interval={range === "30d" ? 6 : 14} />
                <YAxis tick={tickStyle} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={labelStyle} />
                <Line type="monotone" dataKey="count" stroke="#FF6B6B" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Activity distribution */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3 lg:col-span-2">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Activity Distribution (Active Meetups)</p>
          {loading ? <div className="h-48 bg-secondary/40 rounded animate-pulse" /> : activityPie.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No data</p>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <ResponsiveContainer width={220} height={220}>
                <PieChart>
                  <Pie data={activityPie} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={2} dataKey="value">
                    {activityPie.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-x-8 gap-y-2 flex-1">
                {activityPie.map((item, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="text-xs text-foreground font-medium truncate">{item.name}</span>
                    <span className="text-xs text-muted-foreground font-mono ml-auto">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
