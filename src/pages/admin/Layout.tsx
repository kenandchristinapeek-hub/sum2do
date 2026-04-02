import { useState } from "react";
import { NavLink, useNavigate, Outlet } from "react-router-dom";
import {
  LayoutDashboard, Users, CalendarDays, Flag, MapPin, MessageSquare,
  Zap, Shield, BarChart2, Menu, X, LogOut, ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useAdmin } from "@/hooks/useAdmin";

const NAV = [
  { label: "Dashboard",  path: "/admin",             icon: LayoutDashboard, adminOnly: false },
  { label: "Users",      path: "/admin/users",        icon: Users,           adminOnly: false },
  { label: "Meetups",    path: "/admin/meetups",      icon: CalendarDays,    adminOnly: false },
  { label: "Reports",    path: "/admin/reports",      icon: Flag,            adminOnly: false },
  { label: "Pins",       path: "/admin/pins",         icon: MapPin,          adminOnly: false },
  { label: "Messages",   path: "/admin/messages",     icon: MessageSquare,   adminOnly: false },
  { label: "Activities", path: "/admin/activities",   icon: Zap,             adminOnly: true  },
  { label: "Roles",      path: "/admin/roles",        icon: Shield,          adminOnly: true  },
  { label: "Analytics",  path: "/admin/analytics",    icon: BarChart2,       adminOnly: true  },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { profile, signOut } = useAuth();
  const { isAdmin, isModerator, loading } = useAdmin();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isModerator) {
    return (
      <div className="min-h-svh bg-background flex flex-col items-center justify-center gap-4 text-muted-foreground">
        <Shield size={40} className="opacity-30" />
        <p className="font-bold text-lg text-foreground">Access Denied</p>
        <p className="text-sm">You need admin or moderator access to view this page.</p>
        <button onClick={() => navigate("/")} className="text-primary text-sm underline">Go Home</button>
      </div>
    );
  }

  const visibleNav = NAV.filter((n) => !n.adminOnly || isAdmin);

  const Sidebar = ({ mobile = false }: { mobile?: boolean }) => (
    <aside className={cn(
      "flex flex-col bg-card border-r border-border h-full",
      mobile ? "w-full" : "w-56 shrink-0"
    )}>
      {/* Brand */}
      <div className="flex items-center gap-2 px-4 py-4 border-b border-border">
        <div className="w-7 h-7 bg-primary rounded flex items-center justify-center shrink-0">
          <Zap size={14} className="text-primary-foreground" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-black tracking-tighter text-foreground">SUM2DO</p>
          <p className="text-[10px] text-primary font-bold uppercase tracking-widest">
            {isAdmin ? "Admin" : "Moderator"}
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
        {visibleNav.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/admin"}
            onClick={() => setOpen(false)}
            className={({ isActive }) => cn(
              "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <item.icon size={16} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-border space-y-2">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs text-muted-foreground hover:bg-secondary transition-colors"
        >
          <ChevronRight size={14} className="rotate-180" />
          Back to App
        </button>
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground shrink-0 overflow-hidden border border-border">
            {profile?.profile_image
              ? <img src={profile.profile_image} alt="" className="w-full h-full object-cover" />
              : profile?.username?.[0]?.toUpperCase() || "?"}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-foreground truncate">@{profile?.username}</p>
          </div>
          <button onClick={() => { signOut(); navigate("/auth"); }} className="text-muted-foreground hover:text-destructive transition-colors">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="min-h-svh bg-background flex">
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:w-56 z-30">
        <Sidebar />
      </div>

      {/* Mobile sidebar overlay */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-56 z-50">
            <Sidebar mobile />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 md:ml-56 flex flex-col min-h-svh">
        {/* Mobile header */}
        <div className="md:hidden sticky top-0 z-30 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
          <button onClick={() => setOpen(true)} className="text-muted-foreground">
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-primary rounded flex items-center justify-center">
              <Zap size={12} className="text-primary-foreground" />
            </div>
            <span className="text-sm font-black text-foreground">ADMIN</span>
          </div>
        </div>

        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
