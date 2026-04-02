import { useEffect, useState, useCallback } from "react";
import { Search, Shield, ShieldCheck, ShieldOff, ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAdminAction } from "@/lib/adminAudit";
import { format } from "date-fns";
import { toast } from "sonner";

interface RoleUser {
  id: string;
  username: string;
  full_name: string | null;
  profile_image: string | null;
  created_at: string;
  role: string | null;
}

type RoleFilter = "all" | "admin" | "moderator" | "user";

export default function Roles() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<RoleUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const PAGE_SIZE = 25;

  const fetchUsers = useCallback(async () => {
    setLoading(true);

    // First get user_roles if filtering by role
    if (filter === "admin" || filter === "moderator") {
      const { data: roleRows } = await supabase.from("user_roles").select("user_id").eq("role", filter);
      const ids = (roleRows || []).map((r: any) => r.user_id);
      if (ids.length === 0) { setUsers([]); setTotal(0); setLoading(false); return; }

      let q = supabase.from("profiles").select("id, username, full_name, profile_image, created_at", { count: "exact" }).in("id", ids);
      if (search) q = q.ilike("username", `%${search}%`);
      q = q.order("username").range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      const { data, count } = await q;
      const roleMap: Record<string, string> = {};
      (roleRows || []).forEach((r: any) => { roleMap[r.user_id] = filter; });
      setUsers((data || []).map((u: any) => ({ ...u, role: roleMap[u.id] ?? null })));
      setTotal(count || 0);
      setLoading(false);
      return;
    }

    let q = supabase.from("profiles").select("id, username, full_name, profile_image, created_at", { count: "exact" });
    if (search) q = q.ilike("username", `%${search}%`);
    q = q.order("username").range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    const { data, count } = await q;

    // Fetch roles for all returned users
    const ids = (data || []).map((u: any) => u.id);
    const roleMap: Record<string, string> = {};
    if (ids.length > 0) {
      const { data: roles } = await supabase.from("user_roles").select("user_id, role").in("user_id", ids);
      (roles || []).forEach((r: any) => { roleMap[r.user_id] = r.role; });
    }

    let merged = (data || []).map((u: any) => ({ ...u, role: roleMap[u.id] ?? null }));
    if (filter === "user") merged = merged.filter((u) => !u.role);

    setUsers(merged);
    setTotal(count || 0);
    setLoading(false);
  }, [search, filter, page]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useEffect(() => { setPage(0); }, [search, filter]);

  const adminId = profile?.id ?? "";
  const myId = profile?.id ?? "";

  const setRole = async (user: RoleUser, newRole: "admin" | "moderator" | null) => {
    if (user.id === myId) { toast.error("Can't change your own role"); return; }
    setActionLoading(user.id);
    setOpenDropdown(null);

    if (newRole === null) {
      // Remove role
      await supabase.from("user_roles").delete().eq("user_id", user.id);
      await logAdminAction(adminId, `Removed role from @${user.username}`, "user", user.id);
      toast.success(`Removed role from @${user.username}`);
    } else {
      // Upsert role
      const { error } = await supabase.from("user_roles").upsert({ user_id: user.id, role: newRole }, { onConflict: "user_id" });
      if (error) { toast.error("Failed to set role"); setActionLoading(null); return; }
      await logAdminAction(adminId, `Set @${user.username} as ${newRole}`, "user", user.id);
      toast.success(`@${user.username} is now ${newRole}`);
    }
    setActionLoading(null);
    fetchUsers();
  };

  const FILTERS: { key: RoleFilter; label: string }[] = [
    { key: "all", label: "All Users" },
    { key: "admin", label: "Admins" },
    { key: "moderator", label: "Moderators" },
    { key: "user", label: "Regular" },
  ];

  const ROLE_STYLES: Record<string, string> = {
    admin: "text-primary",
    moderator: "text-blue-400",
  };

  const ROLE_ICON = ({ role }: { role: string | null }) => {
    if (role === "admin") return <ShieldCheck size={14} className="text-primary" />;
    if (role === "moderator") return <Shield size={14} className="text-blue-400" />;
    return <ShieldOff size={14} className="text-muted-foreground opacity-40" />;
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-black tracking-tighter text-foreground">ROLES</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage admin and moderator access</p>
      </div>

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
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">User</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Joined</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Current Role</th>
                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Change Role</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-border/50">
                    {[...Array(4)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-secondary rounded animate-pulse w-24" /></td>
                    ))}
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground text-sm">No users found</td></tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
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
                        {user.id === myId && <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">You</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                      {format(new Date(user.created_at), "MMM d yyyy")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ROLE_ICON role={user.role} />
                        <span className={`text-xs font-bold ${ROLE_STYLES[user.role ?? ""] || "text-muted-foreground"}`}>
                          {user.role || "user"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        {user.id === myId ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <div className="relative">
                            <button
                              onClick={() => setOpenDropdown(openDropdown === user.id ? null : user.id)}
                              disabled={actionLoading === user.id}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary border border-border rounded-lg text-xs font-bold text-foreground hover:border-primary/50 transition-colors disabled:opacity-50"
                            >
                              Set Role
                              <ChevronDown size={12} />
                            </button>
                            {openDropdown === user.id && (
                              <div className="absolute right-0 top-full mt-1 z-20 bg-card border border-border rounded-lg shadow-xl py-1 min-w-[140px]">
                                <button
                                  onClick={() => setRole(user, "admin")}
                                  className="w-full px-3 py-2 text-left text-xs font-bold text-primary hover:bg-secondary transition-colors flex items-center gap-2"
                                >
                                  <ShieldCheck size={13} /> Admin
                                </button>
                                <button
                                  onClick={() => setRole(user, "moderator")}
                                  className="w-full px-3 py-2 text-left text-xs font-bold text-blue-400 hover:bg-secondary transition-colors flex items-center gap-2"
                                >
                                  <Shield size={13} /> Moderator
                                </button>
                                <div className="border-t border-border my-1" />
                                <button
                                  onClick={() => setRole(user, null)}
                                  disabled={!user.role}
                                  className="w-full px-3 py-2 text-left text-xs font-bold text-muted-foreground hover:bg-secondary transition-colors flex items-center gap-2 disabled:opacity-40"
                                >
                                  <ShieldOff size={13} /> Remove Role
                                </button>
                              </div>
                            )}
                          </div>
                        )}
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

      {/* Click outside to close dropdown */}
      {openDropdown && (
        <div className="fixed inset-0 z-10" onClick={() => setOpenDropdown(null)} />
      )}
    </div>
  );
}
