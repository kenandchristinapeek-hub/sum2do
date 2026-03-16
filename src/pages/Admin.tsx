import { useState, useEffect } from "react";
import { ArrowLeft, Eye, Ban, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [reports, setReports] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalUsers: 0, activeReports: 0, bannedUsers: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch reports with profiles
      const { data: reportsData } = await supabase
        .from("reports")
        .select(`
          *,
          reporter:profiles!reports_reporter_id_fkey ( username ),
          reported:profiles!reports_reported_user_id_fkey ( username )
        `)
        .order("created_at", { ascending: false });

      setReports(reportsData || []);

      // Stats
      const { count: userCount } = await supabase.from("profiles").select("id", { count: "exact", head: true });
      const openReports = (reportsData || []).filter((r: any) => r.status === "open").length;

      setStats({
        totalUsers: userCount || 0,
        activeReports: openReports,
        bannedUsers: 0,
      });
    } catch {
      toast.error("Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  const dismissReport = async (reportId: string) => {
    // Note: we'd need an admin RLS policy or edge function for this
    toast.info("Admin actions require admin role setup");
  };

  return (
    <div className="min-h-svh bg-background">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-black tracking-tight text-foreground">MODERATION_QUEUE</h1>
      </div>

      <div className="px-4 py-6 space-y-6 max-w-4xl mx-auto">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Total Users", value: stats.totalUsers.toLocaleString() },
                { label: "Active Reports", value: stats.activeReports.toString() },
                { label: "Banned", value: stats.bannedUsers.toString() },
              ].map((stat) => (
                <div key={stat.label} className="border border-border rounded-lg p-4 bg-card">
                  <p className="text-2xl font-black font-mono-tabular text-foreground">{stat.value}</p>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Reports</h2>
              {reports.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">No reports. All clear! 💪</p>
              ) : (
                <div className="space-y-3">
                  {reports.map((report) => (
                    <div key={report.id} className="border border-border rounded-lg p-4 bg-card space-y-3">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest bg-destructive/10 text-destructive">
                          {report.reason}
                        </span>
                        <span className={`ml-2 inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${
                          report.status === "open" ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"
                        }`}>
                          {report.status}
                        </span>
                        {report.description && (
                          <p className="text-sm text-foreground mt-2">{report.description}</p>
                        )}
                        <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                          <span>By: <span className="text-foreground font-semibold">@{report.reporter?.username}</span></span>
                          <span>Against: <span className="text-foreground font-semibold">@{report.reported?.username}</span></span>
                          <span className="font-mono-tabular">{new Date(report.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="gap-1" onClick={() => navigate(`/profile/${report.reported_user_id}`)}>
                          <Eye size={14} /> View Profile
                        </Button>
                        <Button variant="ghost" size="sm" className="gap-1" onClick={() => dismissReport(report.id)}>
                          <Trash2 size={14} /> Dismiss
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
