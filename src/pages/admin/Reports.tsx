import { useEffect, useState, useCallback } from "react";
import { Search, CheckCircle, X, Ban, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAdminAction } from "@/lib/adminAudit";
import { format } from "date-fns";
import { toast } from "sonner";

type Filter = "all" | "open" | "resolved" | "dismissed";

interface Report {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  target_type: string;
  target_id: string;
  created_at: string;
  reporter: { username: string; id: string } | null;
  reported_user: { username: string; id: string; is_banned: boolean } | null;
}

export default function Reports() {
  const { profile } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("open");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const PAGE_SIZE = 20;

  const fetchReports = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("reports")
      .select(
        "id, reason, details, status, target_type, target_id, created_at, reporter:profiles!reports_reporter_id_fkey(id, username), reported_user:profiles!reports_reported_user_id_fkey(id, username, is_banned)",
        { count: "exact" }
      )
      .order("created_at", { ascending: false });

    if (filter !== "all") query = query.eq("status", filter);
    if (search) query = query.ilike("reason", `%${search}%`);
    query = query.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    const { data, count, error } = await query;
    if (error) { toast.error("Failed to load reports"); setLoading(false); return; }
    setReports((data as any) || []);
    setTotal(count || 0);
    setLoading(false);
  }, [search, filter, page]);

  useEffect(() => { fetchReports(); }, [fetchReports]);
  useEffect(() => { setPage(0); }, [search, filter]);

  const adminId = profile?.id ?? "";

  const resolve = async (report: Report) => {
    setActionLoading(report.id + "_resolve");
    const { error } = await supabase.from("reports").update({ status: "resolved" }).eq("id", report.id);
    if (error) { toast.error("Failed"); setActionLoading(null); return; }
    // Increment red flags on reported user
    if (report.reported_user?.id) {
      await supabase.rpc("increment_red_flags", { user_id: report.reported_user.id }).catch(() => {
        supabase.from("profiles")
          .select("red_flags")
          .eq("id", report.reported_user!.id)
          .single()
          .then(({ data }) => {
            supabase.from("profiles").update({ red_flags: (data?.red_flags || 0) + 1 }).eq("id", report.reported_user!.id);
          });
      });
    }
    await logAdminAction(adminId, `Resolved report #${report.id.slice(0, 8)} (${report.reason})`, "report", report.id);
    toast.success("Report resolved");
    setActionLoading(null);
    fetchReports();
  };

  const dismiss = async (report: Report) => {
    setActionLoading(report.id + "_dismiss");
    const { error } = await supabase.from("reports").update({ status: "dismissed" }).eq("id", report.id);
    if (error) { toast.error("Failed"); setActionLoading(null); return; }
    await logAdminAction(adminId, `Dismissed report #${report.id.slice(0, 8)} (${report.reason})`, "report", report.id);
    toast.success("Report dismissed");
    setActionLoading(null);
    fetchReports();
  };

  const banUser = async (report: Report) => {
    if (!report.reported_user) return;
    if (!confirm(`Ban @${report.reported_user.username}?`)) return;
    setActionLoading(report.id + "_ban");
    await supabase.from("profiles").update({ is_banned: true }).eq("id", report.reported_user.id);
    await supabase.from("reports").update({ status: "resolved" }).eq("id", report.id);
    await logAdminAction(adminId, `Banned @${report.reported_user.username} via report`, "user", report.reported_user.id);
    toast.success(`Banned @${report.reported_user.username}`);
    setActionLoading(null);
    fetchReports();
  };

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "open", label: "Open" },
    { key: "resolved", label: "Resolved" },
    { key: "dismissed", label: "Dismissed" },
    { key: "all", label: "All" },
  ];

  const REASON_COLORS: Record<string, string> = {
    spam: "text-yellow-500",
    harassment: "text-orange-500",
    inappropriate: "text-red-400",
    fake: "text-purple-400",
    other: "text-muted-foreground",
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black tracking-tighter text-foreground">REPORTS</h1>
        <p className="text-sm text-muted-foreground mt-1">{total.toLocaleString()} {filter === "all" ? "total" : filter}</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reason…"
            className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors ${filter === f.key ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground hover:text-foreground"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-card border border-border rounded-xl p-4 space-y-2 animate-pulse">
              <div className="h-4 bg-secondary rounded w-32" />
              <div className="h-3 bg-secondary rounded w-64" />
            </div>
          ))
        ) : reports.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-10 text-center text-muted-foreground text-sm">
            No {filter === "all" ? "" : filter} reports
          </div>
        ) : (
          reports.map((report) => (
            <div key={report.id} className="bg-card border border-border rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs font-black uppercase tracking-wider ${REASON_COLORS[report.reason] || "text-muted-foreground"}`}>
                      {report.reason}
                    </span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-xs text-muted-foreground capitalize">{report.target_type}</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      report.status === "open" ? "bg-destructive/20 text-destructive" :
                      report.status === "resolved" ? "bg-green-500/20 text-green-500" :
                      "bg-secondary text-muted-foreground"
                    }`}>
                      {report.status}
                    </span>
                  </div>
                  {report.details && (
                    <p className="text-sm text-foreground">{report.details}</p>
                  )}
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>By <span className="text-primary font-bold">@{report.reporter?.username || "?"}</span></span>
                    {report.reported_user && (
                      <>
                        <span>→</span>
                        <span>Against <span className={`font-bold ${report.reported_user.is_banned ? "text-destructive" : "text-foreground"}`}>@{report.reported_user.username}</span></span>
                        {report.reported_user.is_banned && <span className="text-destructive font-bold">(banned)</span>}
                      </>
                    )}
                    <span>·</span>
                    <span className="font-mono">{format(new Date(report.created_at), "MMM d HH:mm")}</span>
                  </div>
                </div>

                {report.status === "open" && (
                  <div className="flex items-center gap-2 shrink-0">
                    {report.target_id && (
                      <a
                        href={report.target_type === "user" ? `/profile/${report.target_id}` : `/meetup/${report.target_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
                        title="View target"
                      >
                        <ExternalLink size={14} />
                      </a>
                    )}
                    {report.reported_user && !report.reported_user.is_banned && (
                      <button
                        onClick={() => banUser(report)}
                        disabled={!!actionLoading}
                        className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                        title="Ban user"
                      >
                        <Ban size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => dismiss(report)}
                      disabled={!!actionLoading}
                      className="p-1.5 text-muted-foreground hover:text-yellow-500 transition-colors"
                      title="Dismiss"
                    >
                      <X size={14} />
                    </button>
                    <button
                      onClick={() => resolve(report)}
                      disabled={!!actionLoading}
                      className="p-1.5 text-muted-foreground hover:text-green-500 transition-colors"
                      title="Resolve"
                    >
                      <CheckCircle size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
          </p>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => p - 1)} disabled={page === 0} className="px-3 py-1.5 text-xs bg-card border border-border rounded-lg disabled:opacity-40">Prev</button>
            <button onClick={() => setPage((p) => p + 1)} disabled={(page + 1) * PAGE_SIZE >= total} className="px-3 py-1.5 text-xs bg-card border border-border rounded-lg disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
