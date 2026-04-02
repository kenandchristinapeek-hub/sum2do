import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users, CalendarDays, Flag, Ban, Clock, TrendingUp } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, eachDayOfInterval } from "date-fns";

interface Stats {
  totalUsers: number;
  newUsersWeek: number;
  upcomingMeetups: number;
  newMeetupsWeek: number;
  openReports: number;
  bannedUsers: number;
  pendingVerification: number;
  pendingPins: number;
}

function StatCard({
  icon: Icon, label, value, sub, color = "text-primary", onClick,
}: {
  icon: any; label: string; value: number | string; sub?: string;
  color?: string; onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`bg-card border border-border rounded-xl p-4 space-y-2 ${onClick ? "cursor-pointer hover:border-primary/50 transition-colors" : ""}`}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
        <Icon size={16} className={color} />
      </div>
      <p className="text-3xl font-black font-mono text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function groupByDay(rows: { created_at: string }[], days: number) {
  const now = new Date();
  const start = subDays(now, days - 1);
  const dayMap = new Map<string, number>();
  eachDayOfInterval({ start, end: now }).forEach((d) => {
    dayMap.set(format(d, "MMM d"), 0);
  });
  rows.forEach((r) => {
    const key = format(new Date(r.created_at), "MMM d");
    if (dayMap.has(key)) dayMap.set(key, (dayMap.get(key) || 0) + 1);
  });
  return Array.from(dayMap.entries()).map(([date, count]) => ({ date, count }));
}

const ACTIVITY_COLORS = ["#D4FF00", "#FF6B6B", "#4ECDC4", "#A78BFA", "#F97316", "#06B6D4", "#84CC16"];

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats>({ totalUsers: 0, newUsersWeek: 0, upcomingMeetups: 0, newMeetupsWeek: 0, openReports: 0, bannedUsers: 0, pendingVerification: 0, pendingPins: 0 });
  const [userGrowth, setUserGrowth] = useState<any[]>([]);
  const [meetupTrend, setMeetupTrend] = useState<any[]>([]);
  const [topActivities, setTopActivities] = useState<any[]>([]);
  const [recentAudit, setRecentAudit] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    const now = new Date().toISOString();
    const weekAgo = subDays(new Date(), 7).toISOString();
    const monthAgo = subDays(new Date(), 30).toISOString();

    const [
      { count: totalUsers },
      { count: newUsersWeek },
      { count: upcomingMeetups },
      { count: newMeetupsWeek },
      { count: openReports },
      { count: bannedUsers },
      { count: pendingVerification },
      { count: pendingPins },
      { data: recentUsers },
      { data: recentMeetups },
      { data: meetupsWithActivity },
      { data: audit },
    ] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
      supabase.from("meetups").select("id", { count: "exact", head: true }).eq("is_active", true).gte("start_time", now),
      supabase.from("meetups").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
      supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_banned", true),
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("verified_status", "pending"),
      supabase.from("map_pins").select("id", { count: "exact", head: true }).eq("is_approved", false).eq("is_active", true),
      supabase.from("profiles").select("created_at").gte("created_at", monthAgo),
      supabase.from("meetups").select("created_at").gte("created_at", monthAgo),
      supabase.from("meetups").select("activity_id, activities(name)").eq("is_active", true).limit(500),
      supabase.from("admin_audit_log").select("*, admin:profiles!admin_audit_log_admin_id_fkey(username)").order("created_at", { ascending: false }).limit(8),
    ]);

    setStats({
      totalUsers: totalUsers || 0,
      newUsersWeek: newUsersWeek || 0,
      upcomingMeetups: upcomingMeetups || 0,
      newMeetupsWeek: newMeetupsWeek || 0,
      openReports: openReports || 0,
      bannedUsers: bannedUsers || 0,
      pendingVerification: pendingVerification || 0,
      pendingPins: pendingPins || 0,
    });

    setUserGrowth(groupByDay(recentUsers || [], 30));
    setMeetupTrend(groupByDay(recentMeetups || [], 30));

    // Count meetups per activity
    const actMap = new Map<string, number>();
    (meetupsWithActivity || []).forEach((m: any) => {
      const name = m.activities?.name || "Unknown";
      actMap.set(name, (actMap.get(name) || 0) + 1);
    });
    const sorted = Array.from(actMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([name, count]) => ({ name, count }));
    setTopActivities(sorted);
    setRecentAudit(audit || []);
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black tracking-tighter text-foreground">DASHBOARD</h1>
        <p className="text-sm text-muted-foreground mt-1">Platform overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Users" value={stats.totalUsers.toLocaleString()} sub={`+${stats.newUsersWeek} this week`} onClick={() => navigate("/admin/users")} />
        <StatCard icon={CalendarDays} label="Upcoming Meetups" value={stats.upcomingMeetups} sub={`+${stats.newMeetupsWeek} this week`} onClick={() => navigate("/admin/meetups")} />
        <StatCard icon={Flag} label="Open Reports" value={stats.openReports} color={stats.openReports > 0 ? "text-destructive" : "text-primary"} onClick={() => navigate("/admin/reports")} />
        <StatCard icon={Ban} label="Banned Users" value={stats.bannedUsers} color="text-destructive" onClick={() => navigate("/admin/users?filter=banned")} />
        <StatCard icon={Clock} label="Pending Verification" value={stats.pendingVerification} color="text-yellow-500" onClick={() => navigate("/admin/users?filter=pending")} />
        <StatCard icon={TrendingUp} label="Pending Pins" value={stats.pendingPins} onClick={() => navigate("/admin/pins")} />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User growth */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">User Growth · 30 days</p>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={userGrowth}>
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#666" }} tickLine={false} axisLine={false} interval={6} />
              <YAxis tick={{ fontSize: 10, fill: "#666" }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: "#fff" }}
              />
              <Line type="monotone" dataKey="count" stroke="#D4FF00" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Meetup trend */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Meetups Created · 30 days</p>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={meetupTrend}>
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#666" }} tickLine={false} axisLine={false} interval={6} />
              <YAxis tick={{ fontSize: 10, fill: "#666" }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: "#fff" }}
              />
              <Line type="monotone" dataKey="count" stroke="#A78BFA" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Top activities */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Top Activities</p>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={topActivities} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 10, fill: "#666" }} tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#aaa" }} tickLine={false} axisLine={false} width={80} />
              <Tooltip
                contentStyle={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: 8, fontSize: 12 }}
              />
              <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                {topActivities.map((_, i) => (
                  <Cell key={i} fill={ACTIVITY_COLORS[i % ACTIVITY_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recent audit log */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Recent Admin Actions</p>
          {recentAudit.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No actions yet</p>
          ) : (
            <div className="space-y-2">
              {recentAudit.map((log: any) => (
                <div key={log.id} className="flex items-start gap-2 text-xs">
                  <span className="font-bold text-primary shrink-0">@{log.admin?.username || "admin"}</span>
                  <span className="text-foreground flex-1">{log.action}</span>
                  <span className="text-muted-foreground shrink-0 font-mono">
                    {format(new Date(log.created_at), "MMM d HH:mm")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
