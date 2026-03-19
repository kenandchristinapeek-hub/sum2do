import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, UserPlus, UserCheck, Users, Sparkles, X, Check, Clock, ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import BottomNav from "@/components/BottomNav";
import { useFriends } from "@/hooks/useFriends";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

type Tab = "friends" | "requests" | "search" | "suggestions";

function Avatar({ src, name, size = "md" }: { src: string | null; name: string; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "w-10 h-10" : "w-12 h-12";
  return src ? (
    <img src={src} alt="" className={`${dim} rounded-xl object-cover border border-border`} />
  ) : (
    <div className={`${dim} rounded-xl bg-secondary flex items-center justify-center text-lg font-black text-foreground border border-border`}>
      {name?.[0]?.toUpperCase() || "?"}
    </div>
  );
}

export default function FriendsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("friends");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const { friends, pendingReceived, pendingSent, suggestions, loading, sendRequest, acceptRequest, removeFriend } = useFriends();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const tabs: { id: Tab; label: string; icon: any; count?: number }[] = [
    { id: "friends", label: "Friends", icon: Users, count: friends.length },
    { id: "requests", label: "Requests", icon: UserCheck, count: pendingReceived.length },
    { id: "search", label: "Search", icon: Search },
    { id: "suggestions", label: "For You", icon: Sparkles, count: suggestions.length },
  ];

  const handleSearch = async () => {
    if (!searchQuery.trim() || !profile) return;
    setSearching(true);
    try {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, profile_image, bio, verified_status")
        .neq("id", profile.id)
        .ilike("username", `%${searchQuery.trim()}%`)
        .eq("is_banned", false)
        .limit(20);
      setSearchResults(data || []);
    } catch {
      toast.error("Search failed");
    } finally {
      setSearching(false);
    }
  };

  const isAlreadyFriend = (profileId: string) =>
    friends.some(f => f.profile.id === profileId);
  const hasPendingRequest = (profileId: string) =>
    pendingSent.some(f => f.profile.id === profileId) || pendingReceived.some(f => f.profile.id === profileId);

  return (
    <div className="min-h-svh bg-background pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3">
        <h1 className="text-2xl font-black tracking-tighter text-foreground">FRIENDS</h1>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 px-4 pt-3 pb-2 overflow-x-auto no-scrollbar">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wide whitespace-nowrap transition-colors active-press ${
              activeTab === tab.id
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-muted-foreground"
            }`}
          >
            <tab.icon size={14} />
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${
                activeTab === tab.id ? "border-primary-foreground/30 text-primary-foreground" : ""
              }`}>
                {tab.count}
              </Badge>
            )}
          </button>
        ))}
      </div>

      <div className="px-4 py-3 space-y-3 max-w-lg mx-auto">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {/* Friends List */}
            {activeTab === "friends" && (
              <motion.div key="friends" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                {friends.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Users size={40} className="mx-auto mb-3 opacity-40" />
                    <p className="font-bold">No friends yet</p>
                    <p className="text-sm mt-1">Search for people or check suggestions!</p>
                  </div>
                ) : (
                  friends.map(f => (
                    <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
                      <button onClick={() => navigate(`/profile/${f.profile.id}`)} className="active-press">
                        <Avatar src={f.profile.profile_image} name={f.profile.username} />
                      </button>
                      <div className="flex-1 min-w-0" onClick={() => navigate(`/profile/${f.profile.id}`)}>
                        <p className="font-bold text-foreground truncate">@{f.profile.username}</p>
                        <p className="text-xs text-muted-foreground truncate">{f.profile.bio || "No bio"}</p>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => removeFriend(f.id)} className="text-muted-foreground hover:text-destructive shrink-0">
                        <X size={16} />
                      </Button>
                    </div>
                  ))
                )}
              </motion.div>
            )}

            {/* Requests */}
            {activeTab === "requests" && (
              <motion.div key="requests" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                {pendingReceived.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Received</h3>
                    {pendingReceived.map(f => (
                      <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
                        <button onClick={() => navigate(`/profile/${f.profile.id}`)} className="active-press">
                          <Avatar src={f.profile.profile_image} name={f.profile.username} />
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-foreground truncate">@{f.profile.username}</p>
                        </div>
                        <div className="flex gap-1.5">
                          <Button size="sm" onClick={() => acceptRequest(f.id)} className="h-8 gap-1">
                            <Check size={14} /> Accept
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => removeFriend(f.id)} className="h-8 w-8 text-muted-foreground">
                            <X size={14} />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {pendingSent.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Sent</h3>
                    {pendingSent.map(f => (
                      <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
                        <button onClick={() => navigate(`/profile/${f.profile.id}`)} className="active-press">
                          <Avatar src={f.profile.profile_image} name={f.profile.username} />
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-foreground truncate">@{f.profile.username}</p>
                        </div>
                        <Badge variant="secondary" className="gap-1 text-xs">
                          <Clock size={12} /> Pending
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
                {pendingReceived.length === 0 && pendingSent.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    <UserCheck size={40} className="mx-auto mb-3 opacity-40" />
                    <p className="font-bold">No pending requests</p>
                  </div>
                )}
              </motion.div>
            )}

            {/* Search */}
            {activeTab === "search" && (
              <motion.div key="search" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                <form
                  onSubmit={e => { e.preventDefault(); handleSearch(); }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search by username..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="pl-9 bg-secondary border-border"
                    />
                  </div>
                  <Button type="submit" disabled={searching} size="sm">
                    Go
                  </Button>
                </form>
                {searchResults.map((p: any) => (
                  <div key={p.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
                    <button onClick={() => navigate(`/profile/${p.id}`)} className="active-press">
                      <Avatar src={p.profile_image} name={p.username} />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground truncate">@{p.username}</p>
                      <p className="text-xs text-muted-foreground truncate">{p.bio || "No bio"}</p>
                    </div>
                    {isAlreadyFriend(p.id) ? (
                      <Badge variant="secondary" className="text-xs">Friends</Badge>
                    ) : hasPendingRequest(p.id) ? (
                      <Badge variant="secondary" className="text-xs gap-1"><Clock size={12} /> Pending</Badge>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => sendRequest(p.id)} className="h-8 gap-1">
                        <UserPlus size={14} /> Add
                      </Button>
                    )}
                  </div>
                ))}
                {searchResults.length === 0 && searchQuery && !searching && (
                  <p className="text-center text-sm text-muted-foreground py-8">No users found</p>
                )}
              </motion.div>
            )}

            {/* Suggestions */}
            {activeTab === "suggestions" && (
              <motion.div key="suggestions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                {suggestions.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Sparkles size={40} className="mx-auto mb-3 opacity-40" />
                    <p className="font-bold">No suggestions yet</p>
                    <p className="text-sm mt-1">Add sports to your profile to get matches</p>
                  </div>
                ) : (
                  suggestions.map(s => (
                    <div key={s.profile_id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
                      <button onClick={() => navigate(`/profile/${s.profile_id}`)} className="active-press">
                        <Avatar src={s.profile_image} name={s.username} />
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-foreground truncate">@{s.username}</p>
                        <div className="flex gap-2 mt-0.5">
                          {s.shared_activities > 0 && (
                            <span className="text-[10px] text-primary font-bold">{s.shared_activities} shared sport{s.shared_activities > 1 ? "s" : ""}</span>
                          )}
                          {s.distance_km != null && s.distance_km < 100 && (
                            <span className="text-[10px] text-muted-foreground">{Math.round(s.distance_km)} km away</span>
                          )}
                        </div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => sendRequest(s.profile_id)} className="h-8 gap-1">
                        <UserPlus size={14} /> Add
                      </Button>
                    </div>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
