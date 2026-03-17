import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, SlidersHorizontal, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import BottomNav from "@/components/BottomNav";
import MeetupCard, { type Meetup } from "@/components/MeetupCard";
import ActivityIcon from "@/components/ActivityIcon";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

// Activity filters loaded dynamically

export default function HomePage() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [meetups, setMeetups] = useState<Meetup[]>([]);
  const [loading, setLoading] = useState(true);
  const [activityFilters, setActivityFilters] = useState<string[]>(["All"]);
  const navigate = useNavigate();
  const { profile } = useAuth();

  useEffect(() => {
    fetchMeetups();
    supabase.from("activities").select("name").order("name").then(({ data }) => {
      if (data) setActivityFilters(["All", ...data.map((a: any) => a.name)]);
    });
  }, []);

  const fetchMeetups = async () => {
    try {
      const { data, error } = await supabase
        .from("meetups")
        .select(`
          *,
          activities ( name, slug ),
          creator:profiles!meetups_creator_id_fkey ( username, verified_status ),
          meetup_participants ( id )
        `)
        .eq("is_active", true)
        .order("start_time", { ascending: true });

      if (error) throw error;

      const mapped: Meetup[] = (data || []).map((m: any) => ({
        id: m.id,
        title: m.title,
        activity: m.activities?.name || "Unknown",
        location_name: m.location_name,
        start_time: m.start_time,
        participants: m.meetup_participants?.length || 0,
        max_participants: m.max_participants,
        creator: {
          username: m.creator?.username || "unknown",
          verified: m.creator?.verified_status === "verified",
        },
        description: m.description,
      }));
      setMeetups(mapped);
    } catch (err: any) {
      toast.error("Failed to load meetups");
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (meetupId: string) => {
    if (!profile) return;
    try {
      const { error } = await supabase.from("meetup_participants").insert({
        meetup_id: meetupId,
        user_id: profile.id,
      });
      if (error) throw error;
      toast.success("Joined meetup!");
      fetchMeetups();
    } catch (err: any) {
      toast.error(err.message || "Failed to join");
    }
  };

  const filtered = meetups.filter((m) => {
    const matchesActivity = activeFilter === "All" || m.activity === activeFilter;
    const matchesSearch =
      !searchQuery ||
      m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.location_name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesActivity && matchesSearch;
  });

  return (
    <div className="min-h-svh bg-background pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 pt-4 pb-3 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black tracking-tighter text-foreground">DISCOVER</h1>
          <div className="flex items-center gap-1 text-xs text-primary">
            <MapPin size={14} />
            <span className="font-semibold">Nearby</span>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search meetups..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 h-10 bg-secondary border-border text-foreground" />
          </div>
          <Button variant="outline" size="icon" className="h-10 w-10 shrink-0">
            <SlidersHorizontal size={16} />
          </Button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-hide">
          {ACTIVITY_FILTERS.map((act) => (
            <button
              key={act}
              onClick={() => setActiveFilter(act)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase whitespace-nowrap transition-all active-press ${
                activeFilter === act
                  ? "bg-primary text-primary-foreground shadow-brutal-sm"
                  : "bg-secondary text-muted-foreground border border-border"
              }`}
            >
              {act !== "All" && <ActivityIcon activity={act} size={13} />}
              {act}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 py-3 flex items-center gap-4">
        <span className="text-xs text-muted-foreground">
          <span className="font-mono-tabular text-foreground font-bold">{filtered.length}</span> meetups nearby
        </span>
      </div>

      <div className="px-4 space-y-3">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <AnimatePresence>
            {filtered.map((meetup) => (
              <MeetupCard
                key={meetup.id}
                meetup={meetup}
                onOpen={() => navigate(`/meetup/${meetup.id}`)}
                onJoin={() => handleJoin(meetup.id)}
              />
            ))}
          </AnimatePresence>
        )}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-sm">No meetups found. Create one!</p>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
