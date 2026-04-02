import { useEffect, useState, useCallback } from "react";
import { Search, X, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAdminAction } from "@/lib/adminAudit";
import { format } from "date-fns";
import { toast } from "sonner";

type Filter = "all" | "active" | "past" | "cancelled";

interface AdminMeetup {
  id: string;
  title: string;
  start_time: string;
  end_time: string | null;
  is_active: boolean;
  max_participants: number | null;
  created_at: string;
  creator: { username: string } | null;
  activity: { name: string } | null;
  participant_count: number;
}

export default function Meetups() {
  const { profile } = useAuth();
  const [meetups, setMeetups] = useState<AdminMeetup[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState<"start_time" | "created_at">("start_time");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const PAGE_SIZE = 25;
  const now = new Date().toISOString();

  const fetchMeetups = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("meetups")
      .select("id, title, start_time, end_time, is_active, max_participants, created_at, creator:profiles!meetups_creator_id_fkey(username), activity:activities(name)", { count: "exact" });

    if (search) query = query.ilike("title", `%${search}%`);
    if (filter === "active") query = query.eq("is_active", true).gte("start_time", now);
    if (filter === "past") query = query.eq("is_active", true).lt("start_time", now);
    if (filter === "cancelled") query = query.eq("is_active", false);

    query = query.order(sortBy, { ascending: sortDir === "asc" }).range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    const { data, count, error } = await query;
    if (error) { toast.error("Failed to load meetups"); setLoading(false); return; }

    // Fetch participant counts
    const ids = (data || []).map((m: any) => m.id);
    let countMap: Record<string, number> = {};
    if (ids.length > 0) {
      const { data: parts } = await supabase
        .from("meetup_participants")
        .select("meetup_id")
        .in("meetup_id", ids)
        .eq("status", "joined");
      (parts || []).forEach((p: any) => {
        countMap[p.meetup_id] = (countMap[p.meetup_id] || 0) + 1;
      });
    }

    setMeetups((data || []).map((m: any) => ({ ...m, participant_count: countMap[m.id] || 0 })));
    setTotal(count || 0);
    setLoading(false);
  }, [search, filter, page, sortBy, sortDir]);

  useEffect(() => { fetchMeetups(); }, [fetchMeetups]);
  useEffect(() => { setPage(0); }, [search, filter, sortBy, sortDir]);

  const cancelMeetup = async (meetup: AdminMeetup) => {
    if (!confirm(`Cancel "${meetup.title}"? This cannot be undone.`)) return;
    setActionLoading(meetup.id);
    const { error } = await supabase.from("meetups").update({ is_active: false }).eq("id", meetup.id);
    if (error) { toast.error("Failed to cancel meetup"); setActionLoading(null); return; }
    await logAdminAction(profile?.id ?? "", `Cancelled meetup "${meetup.title}"`, "meetup", meetup.id);
    toast.success("Meetup cancelled");
    setActionLoading(null);
    fetchMeetups();
  };

  const deleteMeetup = async (meetup: AdminMeetup) => {
    if (!confirm(`Permanently delete "${meetup.title}"? This cannot be undone.`)) return;
    setActionLoading(meetup.id + "_del");
    const { error } = await supabase.from("meetups").delete().eq("id", meetup.id);
    if (error) { toast.error("Failed to delete meetup"); setActionLoading(null); return; }
    await logAdminAction(profile?.id ?? "", `Deleted meetup "${meetup.title}"`, "meetup", meetup.id);
    toast.success("Meetup deleted");
    setActionLoading(null);
    fetchMeetups();
  };

  const toggleSort = (col: "start_time" | "created_at") => {
    if (sortBy === col) setSortDir((d) => d === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir("desc"); }
  };

  const SortIcon = ({ col }: { col: string }) =>
    sortBy === col
      ? sortDir === "desc" ? <ChevronDown size={12} className="inline ml-0.5" /> : <ChevronUp size={12} className="inline ml-0.5" />
      : null;

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "past", label: "Past" },
    { key: "cancelled", label: "Cancelled" },
  ];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black tracking-tighter text-foreground">MEETUPS</h1>
        <p className="text-sm text-muted-foreground mt-1">{total.toLocaleString()} total</p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title…"
            className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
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

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Meetup</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Activity</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Creator</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Participants</th>
                <th
                  className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("start_time")}
                >
                  Start <SortIcon col="start_time" />
                </th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Status</th>
                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-border/50">
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-secondary rounded animate-pulse w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : meetups.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground text-sm">No meetups found</td></tr>
              ) : (
                meetups.map((meetup) => {
                  const isPast = new Date(meetup.start_time) < new Date();
                  return (
                    <tr key={meetup.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-bold text-foreground max-w-[200px] truncate">{meetup.title}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{meetup.activity?.name || "—"}</td>
                      <td className="px-4 py-3 text-xs text-primary font-bold">@{meetup.creator?.username || "?"}</td>
                      <td className="px-4 py-3 text-xs font-mono text-foreground">
                        {meetup.participant_count}{meetup.max_participants ? `/${meetup.max_participants}` : ""}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                        {format(new Date(meetup.start_time), "MMM d HH:mm")}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-bold ${!meetup.is_active ? "text-muted-foreground" : isPast ? "text-yellow-500" : "text-green-500"}`}>
                          {!meetup.is_active ? "Cancelled" : isPast ? "Past" : "Active"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <a href={`/meetup/${meetup.id}`} target="_blank" rel="noreferrer" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" title="View">
                            <ExternalLink size={13} />
                          </a>
                          {meetup.is_active && (
                            <button
                              onClick={() => cancelMeetup(meetup)}
                              disabled={actionLoading === meetup.id}
                              className="px-2 py-1 text-xs font-bold text-yellow-500 hover:text-yellow-400 transition-colors disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          )}
                          <button
                            onClick={() => deleteMeetup(meetup)}
                            disabled={actionLoading === meetup.id + "_del"}
                            className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {total > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => p - 1)} disabled={page === 0} className="px-3 py-1.5 text-xs bg-secondary rounded-lg disabled:opacity-40">Prev</button>
              <button onClick={() => setPage((p) => p + 1)} disabled={(page + 1) * PAGE_SIZE >= total} className="px-3 py-1.5 text-xs bg-secondary rounded-lg disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
