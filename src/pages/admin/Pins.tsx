import { useEffect, useState, useCallback } from "react";
import { Search, CheckCircle, X, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAdminAction } from "@/lib/adminAudit";
import { format } from "date-fns";
import { toast } from "sonner";

type Filter = "pending" | "approved" | "all";

interface Pin {
  id: string;
  name: string;
  description: string | null;
  lat: number;
  lng: number;
  is_approved: boolean;
  is_active: boolean;
  created_at: string;
  creator: { username: string; id: string } | null;
  activity: { name: string } | null;
}

export default function Pins() {
  const { profile } = useAuth();
  const [pins, setPins] = useState<Pin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("pending");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const PAGE_SIZE = 25;

  const fetchPins = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("map_pins")
      .select(
        "id, name, description, lat, lng, is_approved, is_active, created_at, creator:profiles!map_pins_creator_id_fkey(id, username), activity:activities(name)",
        { count: "exact" }
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (filter === "pending") query = query.eq("is_approved", false);
    if (filter === "approved") query = query.eq("is_approved", true);
    if (search) query = query.ilike("name", `%${search}%`);
    query = query.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    const { data, count, error } = await query;
    if (error) { toast.error("Failed to load pins"); setLoading(false); return; }
    setPins((data as any) || []);
    setTotal(count || 0);
    setLoading(false);
  }, [search, filter, page]);

  useEffect(() => { fetchPins(); }, [fetchPins]);
  useEffect(() => { setPage(0); }, [search, filter]);

  const adminId = profile?.id ?? "";

  const approve = async (pin: Pin) => {
    setActionLoading(pin.id + "_approve");
    const { error } = await supabase.from("map_pins").update({ is_approved: true }).eq("id", pin.id);
    if (error) { toast.error("Failed"); setActionLoading(null); return; }
    await logAdminAction(adminId, `Approved pin "${pin.name}"`, "pin", pin.id);
    toast.success(`Approved "${pin.name}"`);
    setActionLoading(null);
    fetchPins();
  };

  const reject = async (pin: Pin) => {
    setActionLoading(pin.id + "_reject");
    const { error } = await supabase.from("map_pins").update({ is_active: false }).eq("id", pin.id);
    if (error) { toast.error("Failed"); setActionLoading(null); return; }
    await logAdminAction(adminId, `Rejected pin "${pin.name}"`, "pin", pin.id);
    toast.success(`Rejected "${pin.name}"`);
    setActionLoading(null);
    fetchPins();
  };

  const deletePin = async (pin: Pin) => {
    if (!confirm(`Delete pin "${pin.name}"?`)) return;
    setActionLoading(pin.id + "_del");
    const { error } = await supabase.from("map_pins").delete().eq("id", pin.id);
    if (error) { toast.error("Failed"); setActionLoading(null); return; }
    await logAdminAction(adminId, `Deleted pin "${pin.name}"`, "pin", pin.id);
    toast.success("Pin deleted");
    setActionLoading(null);
    fetchPins();
  };

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "pending", label: "Pending" },
    { key: "approved", label: "Approved" },
    { key: "all", label: "All" },
  ];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black tracking-tighter text-foreground">PINS</h1>
        <p className="text-sm text-muted-foreground mt-1">{total.toLocaleString()} {filter} pins</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pin name…"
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

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Pin</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Activity</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Creator</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Location</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Submitted</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Status</th>
                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-border/50">
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-secondary rounded animate-pulse w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : pins.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <MapPin size={24} className="mx-auto mb-2 text-muted-foreground opacity-40" />
                    <p className="text-sm text-muted-foreground">No {filter === "all" ? "" : filter} pins</p>
                  </td>
                </tr>
              ) : (
                pins.map((pin) => (
                  <tr key={pin.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-bold text-foreground max-w-[160px] truncate">{pin.name}</p>
                      {pin.description && <p className="text-xs text-muted-foreground max-w-[160px] truncate">{pin.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{pin.activity?.name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-primary font-bold">@{pin.creator?.username || "?"}</td>
                    <td className="px-4 py-3">
                      <a
                        href={`https://maps.google.com/?q=${pin.lat},${pin.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-muted-foreground hover:text-primary font-mono transition-colors"
                      >
                        {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}
                      </a>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                      {format(new Date(pin.created_at), "MMM d yyyy")}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-bold ${pin.is_approved ? "text-green-500" : "text-yellow-500"}`}>
                        {pin.is_approved ? "Approved" : "Pending"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {!pin.is_approved && (
                          <button
                            onClick={() => approve(pin)}
                            disabled={actionLoading === pin.id + "_approve"}
                            className="p-1.5 text-muted-foreground hover:text-green-500 transition-colors"
                            title="Approve"
                          >
                            <CheckCircle size={14} />
                          </button>
                        )}
                        {!pin.is_approved && (
                          <button
                            onClick={() => reject(pin)}
                            disabled={actionLoading === pin.id + "_reject"}
                            className="p-1.5 text-muted-foreground hover:text-yellow-500 transition-colors"
                            title="Reject"
                          >
                            <X size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => deletePin(pin)}
                          disabled={actionLoading === pin.id + "_del"}
                          className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                          title="Delete"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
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
