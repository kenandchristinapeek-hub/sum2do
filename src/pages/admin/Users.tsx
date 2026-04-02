import { useEffect, useState, useCallback } from "react";
import { Search, Ban, CheckCircle, ChevronDown, ChevronUp, Shield, AlertTriangle, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/hooks/useAdmin";
import { useAuth } from "@/hooks/useAuth";
import { logAdminAction } from "@/lib/adminAudit";
import VerifyModal from "@/components/admin/VerifyModal";
import { format } from "date-fns";
import { toast } from "sonner";

type Filter = "all" | "banned" | "pending" | "flagged";

interface AdminUser {
  id: string;
  username: string;
  full_name: string | null;
  profile_image: string | null;
  is_banned: boolean;
  verified_status: string;
  red_flags: number;
  created_at: string;
  role?: string | null;
}

const VERIFIED_COLORS: Record<string, string> = {
  verified: "text-green-500",
  pending: "text-yellow-500",
  unverified: "text-muted-foreground",
  rejected: "text-destructive",
};

export default function Users() {
  const { profile } = useAuth();
  const { isAdmin } = useAdmin();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState<"created_at" | "red_flags">("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [verifyUser, setVerifyUser] = useState<AdminUser | null>(null);

  const PAGE_SIZE = 25;

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("profiles")
      .select("id, username, full_name, profile_image, is_banned, verified_status, red_flags, created_at", { count: "exact" });

    if (search) query = query.ilike("username", `%${search}%`);
    if (filter === "banned") query = query.eq("is_banned", true);
    if (filter === "pending") query = query.eq("verified_status", "pending");
    if (filter === "flagged") query = query.gte("red_flags", 3);

    query = query.order(sortBy, { ascending: sortDir === "asc" }).range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    const { data, count, error } = await query;
    if (error) { toast.error("Failed to load users"); setLoading(false); return; }

    // Fetch roles for these users if admin
    let roleMap: Record<string, string> = {};
    if (isAdmin && data && data.length > 0) {
      const ids = data.map((u) => u.id);
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", ids);
      (roles || []).forEach((r: any) => { roleMap[r.user_id] = r.role; });
    }

    setUsers((data || []).map((u) => ({ ...u, role: roleMap[u.id] ?? null })));
    setTotal(count || 0);
    setLoading(false);
  }, [search, filter, page, sortBy, sortDir, isAdmin]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useEffect(() => { setPage(0); }, [search, filter, sortBy, sortDir]);

  const adminId = profile?.id ?? "";

  const toggleBan = async (user: AdminUser) => {
    setActionLoading(user.id + "_ban");
    const newBanned = !user.is_banned;
    const { error } = await supabase.from("profiles").update({ is_banned: newBanned }).eq("id", user.id);
    if (error) { toast.error("Action failed"); setActionLoading(null); return; }
    await logAdminAction(adminId, newBanned ? `Banned @${user.username}` : `Unbanned @${user.username}`, "user", user.id);
    toast.success(newBanned ? `Banned @${user.username}` : `Unbanned @${user.username}`);
    setActionLoading(null);
    fetchUsers();
  };

  const setVerified = async (user: AdminUser, status: "verified" | "rejected") => {
    setActionLoading(user.id + "_verify");
    const { error } = await supabase.from("profiles").update({ verified_status: status }).eq("id", user.id);
    if (error) { toast.error("Action failed"); setActionLoading(null); return; }
    await logAdminAction(adminId, `${status === "verified" ? "Verified" : "Rejected"} @${user.username}`, "user", user.id);
    toast.success(`@${user.username} ${status}`);
    setActionLoading(null);
    fetchUsers();
  };

  const adjustFlags = async (user: AdminUser, delta: number) => {
    const newVal = Math.max(0, (user.red_flags || 0) + delta);
    setActionLoading(user.id + "_flags");
    const { error } = await supabase.from("profiles").update({ red_flags: newVal }).eq("id", user.id);
    if (error) { toast.error("Action failed"); setActionLoading(null); return; }
    await logAdminAction(adminId, `${delta > 0 ? "Added" : "Removed"} red flag for @${user.username} (now ${newVal})`, "user", user.id);
    setActionLoading(null);
    fetchUsers();
  };

  const toggleSort = (col: "created_at" | "red_flags") => {
    if (sortBy === col) setSortDir((d) => d === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir("desc"); }
  };

  const SortIcon = ({ col }: { col: string }) =>
    sortBy === col
      ? sortDir === "desc" ? <ChevronDown size={12} className="inline ml-0.5" /> : <ChevronUp size={12} className="inline ml-0.5" />
      : null;

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "banned", label: "Banned" },
    { key: "pending", label: "Pending Verify" },
    { key: "flagged", label: "Flagged (3+)" },
  ];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black tracking-tighter text-foreground">USERS</h1>
        <p className="text-sm text-muted-foreground mt-1">{total.toLocaleString()} total</p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username…"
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
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">User</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Status</th>
                {isAdmin && <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Role</th>}
                <th
                  className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("red_flags")}
                >
                  Flags <SortIcon col="red_flags" />
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("created_at")}
                >
                  Joined <SortIcon col="created_at" />
                </th>
                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-border/50">
                    {[...Array(isAdmin ? 6 : 5)].map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-secondary rounded animate-pulse w-24" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="px-4 py-10 text-center text-muted-foreground text-sm">No users found</td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    {/* User */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-secondary shrink-0 overflow-hidden border border-border">
                          {user.profile_image
                            ? <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
                            : <span className="w-full h-full flex items-center justify-center text-xs font-bold text-foreground">{user.username?.[0]?.toUpperCase()}</span>
                          }
                        </div>
                        <div>
                          <p className="font-bold text-foreground">@{user.username}</p>
                          {user.full_name && <p className="text-xs text-muted-foreground">{user.full_name}</p>}
                        </div>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {user.is_banned && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-destructive"><Ban size={10} /> Banned</span>
                        )}
                        <span className={`text-xs font-bold capitalize ${VERIFIED_COLORS[user.verified_status] || "text-muted-foreground"}`}>
                          {user.verified_status}
                        </span>
                      </div>
                    </td>

                    {/* Role */}
                    {isAdmin && (
                      <td className="px-4 py-3">
                        <span className={`text-xs font-bold ${user.role === "admin" ? "text-primary" : user.role === "moderator" ? "text-blue-400" : "text-muted-foreground"}`}>
                          {user.role || "user"}
                        </span>
                      </td>
                    )}

                    {/* Flags */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <span className={`font-mono font-bold text-sm ${user.red_flags >= 5 ? "text-destructive" : user.red_flags >= 3 ? "text-yellow-500" : "text-foreground"}`}>
                          {user.red_flags}
                        </span>
                        <button onClick={() => adjustFlags(user, 1)} disabled={actionLoading === user.id + "_flags"} className="text-muted-foreground hover:text-destructive transition-colors px-1">+</button>
                        <button onClick={() => adjustFlags(user, -1)} disabled={actionLoading === user.id + "_flags" || user.red_flags === 0} className="text-muted-foreground hover:text-green-500 transition-colors px-1">-</button>
                      </div>
                    </td>

                    {/* Joined */}
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                      {format(new Date(user.created_at), "MMM d yyyy")}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <a href={`/profile/${user.id}`} target="_blank" rel="noreferrer" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded" title="View Profile">
                          <Eye size={14} />
                        </a>

                        {user.verified_status === "pending" && (
                          <button
                            onClick={() => setVerifyUser(user)}
                            className="p-1.5 text-muted-foreground hover:text-primary transition-colors rounded"
                            title="Review Verification"
                          >
                            <Shield size={14} />
                          </button>
                        )}

                        {user.verified_status === "pending" && (
                          <>
                            <button
                              onClick={() => setVerified(user, "verified")}
                              disabled={actionLoading === user.id + "_verify"}
                              className="p-1.5 text-muted-foreground hover:text-green-500 transition-colors rounded"
                              title="Approve Verification"
                            >
                              <CheckCircle size={14} />
                            </button>
                            <button
                              onClick={() => setVerified(user, "rejected")}
                              disabled={actionLoading === user.id + "_verify"}
                              className="p-1.5 text-muted-foreground hover:text-destructive transition-colors rounded"
                              title="Reject Verification"
                            >
                              <AlertTriangle size={14} />
                            </button>
                          </>
                        )}

                        <button
                          onClick={() => toggleBan(user)}
                          disabled={actionLoading === user.id + "_ban"}
                          className={`p-1.5 transition-colors rounded ${user.is_banned ? "text-yellow-500 hover:text-green-500" : "text-muted-foreground hover:text-destructive"}`}
                          title={user.is_banned ? "Unban User" : "Ban User"}
                        >
                          {user.is_banned ? <CheckCircle size={14} /> : <Ban size={14} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => p - 1)}
                disabled={page === 0}
                className="px-3 py-1.5 text-xs bg-secondary rounded-lg disabled:opacity-40 hover:bg-secondary/80 transition-colors"
              >
                Prev
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={(page + 1) * PAGE_SIZE >= total}
                className="px-3 py-1.5 text-xs bg-secondary rounded-lg disabled:opacity-40 hover:bg-secondary/80 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      {verifyUser && (
        <VerifyModal
          user={verifyUser}
          onClose={() => setVerifyUser(null)}
          onDone={() => fetchUsers()}
        />
      )}
    </div>
  );
}
