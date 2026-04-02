import { Map, Plus, MessageSquare, User, Users } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [unreadChats, setUnreadChats] = useState(0);
  const [pendingRequests, setPendingRequests] = useState(0);

  useEffect(() => {
    if (!profile) return;
    checkUnread();
    checkFriendRequests();
  }, [profile, location.pathname]);

  const checkUnread = async () => {
    if (!profile) return;
    try {
      // Get meetups user is in
      const [{ data: p }, { data: c }] = await Promise.all([
        supabase.from("meetup_participants").select("meetup_id").eq("user_id", profile.id),
        supabase.from("meetups").select("id").eq("creator_id", profile.id),
      ]);
      const ids = new Set<string>();
      p?.forEach((r: any) => ids.add(r.meetup_id));
      c?.forEach((r: any) => ids.add(r.id));
      if (ids.size === 0) { setUnreadChats(0); return; }

      // Get last read times from localStorage
      const lastRead: Record<string, string> = JSON.parse(localStorage.getItem("chatLastRead") || "{}");

      let unread = 0;
      for (const meetupId of ids) {
        const since = lastRead[meetupId];
        const query = supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("meetup_id", meetupId)
          .neq("sender_id", profile.id);
        if (since) query.gt("created_at", since);
        const { count } = await query;
        if (count && count > 0) unread++;
      }
      setUnreadChats(unread);
    } catch {}
  };

  const checkFriendRequests = async () => {
    if (!profile) return;
    try {
      const { count } = await supabase
        .from("friendships")
        .select("id", { count: "exact", head: true })
        .eq("addressee_id", profile.id)
        .eq("status", "pending");
      setPendingRequests(count || 0);
    } catch {}
  };

  const navItems = [
    { icon: Users, label: "Friends", path: "/friends", badge: pendingRequests },
    { icon: Map, label: "Map", path: "/map", badge: 0 },
    { icon: Plus, label: "Create", path: "/create", badge: 0 },
    { icon: MessageSquare, label: "Chats", path: "/chats", badge: unreadChats },
    { icon: User, label: "Profile", path: "/profile", badge: 0 },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur-sm safe-area-bottom">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto">
        {navItems.map((item) => {
          const active = location.pathname === item.path || location.pathname.startsWith(item.path + "/");
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                "flex flex-col items-center gap-1 px-3 py-2 transition-colors active-press relative",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <div className="relative">
                <item.icon size={20} strokeWidth={active ? 2.5 : 1.5} />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-destructive rounded-full text-[9px] font-black text-white flex items-center justify-center">
                    {item.badge > 9 ? "9+" : item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-semibold tracking-wide uppercase">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
