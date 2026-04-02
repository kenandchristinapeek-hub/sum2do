import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, SlidersHorizontal, MapPin, Clock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import BottomNav from "@/components/BottomNav";
import MeetupCard, { type Meetup } from "@/components/MeetupCard";
import ActivityIcon from "@/components/ActivityIcon";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

function getDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface MeetupWithMeta extends Meetup {
  latitude: number | null;
  longitude: number | null;
  distanceKm?: number;
  isPast: boolean;
}

export default function HomePage() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [meetups, setMeetups] = useState<MeetupWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [activityFilters, setActivityFilters] = useState<string[]>(["All"]);
  const [showPast, setShowPast] = useState(false);
  const [userSports, setUserSports] = useState<string[]>([]);
  const navigate = useNavigate();
  const { profile } = useAuth();

  useEffect(() => {
    fetchMeetups();
    supabase
      .from("activities")
      .select("name")
      .order("name")
      .then(({ data }) => {
        if (data) setActivityFilters(["All", ...data.map((a: any) => a.name)]);
      })
      .catch(() => {});
  }, []);

  // Fetch user's sports for default filter prioritization
  useEffect(() => {
    if (!profile) return;
    supabase
      .from("user_sports")
      .select("activities ( name )")
      .eq("user_id", profile.id)
      .then(({ data }) => {
        if (data) setUserSports(data.map((s: any) => s.activities?.name).filter(Boolean));
      })
      .catch(() => {});
  }, [profile]);

  const fetchMeetups = async () => {
    try {
      const { data, error } = await supabase
        .from("meetups")
        .select(`
          *,
          activities ( name, slug ),
          creator:profiles!meetups_creator_id_fkey ( username, verified_status, is_banned ),
          meetup_participants ( id )
        `)
        .eq("is_active", true)
        .order("start_time", { ascending: true });

      if (error) throw error;

      const now = new Date();
      const mapped: MeetupWithMeta[] = (data || [])
        .filter((m: any) => !m.creator?.is_banned)
        .map((m: any) => {
          const distanceKm =
            profile?.location_lat && profile?.location_lng && m.latitude && m.longitude
              ? getDistanceKm(profile.location_lat, profile.location_lng, m.latitude, m.longitude)
              : undefined;

          return {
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
            latitude: m.latitude,
            longitude: m.longitude,
            distanceKm,
            isPast: new Date(m.start_time) < now,
          };
        });

      // Sort: upcoming first sorted by distance (if available), then past
      mapped.sort((a, b) => {
        if (a.isPast !== b.isPast) return a.isPast ? 1 : -1;
        if (a.distanceKm !== undefined && b.distanceKm !== undefined)
          return a.distanceKm - b.distanceKm;
        return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
      });

      setMeetups(mapped);
    } catch {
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

  // Put user's sports first in filter tabs
  const sortedFilters = [
    "All",
    ...userSports.filter((s) => activityFilters.includes(s)),
    ...activityFilters.filter((f) => f !== "All" && !userSports.includes(f)),
  ].filter((v, i, arr) => arr.indexOf(v) === i);

  const filtered = meetups.filter((m) => {
    if (!showPast && m.isPast) return false;
    const matchesActivity = activeFilter === "All" || m.activity === activeFilter;
    const matchesSearch =
      !searchQuery ||
      m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.location_name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesActivity && matchesSearch;
  });

  const upcomingCount = meetups.filter((m) => !m.isPast).length;

  return (
    <div className="min-h-svh bg-background pb-20">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 pt-4 pb-3 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black tracking-tighter text-foreground">DISCOVER</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPast(!showPast)}
              className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full transition-colors ${
                showPast ? "bg-primary/10 text-primary" : "text-muted-foreground"
              }`}
            >
              <Clock size={12} />
              {showPast ? "Hiding Past" : "Show Past"}
            </button>
            <div className="flex items-center gap-1 text-xs text-primary">
              <MapPin size={14} />
              <span className="font-semibold">Nearby</span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search meetups..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 bg-secondary border-border text-foreground"
            />
          </div>
          <Button variant="outline" size="icon" className="h-10 w-10 shrink-0">
            <SlidersHorizontal size={16} />
          </Button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-hide">
          {sortedFilters.map((act) => (
            <button
              key={act}
              onClick={() => setActiveFilter(act)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase whitespace-nowrap transition-all active-press ${
                activeFilter === act
                  ? "bg-primary text-primary-foreground shadow-brutal-sm"
                  : userSports.includes(act)
                  ? "bg-primary/10 text-primary border border-primary/30"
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
          <span className="font-mono-tabular text-foreground font-bold">{filtered.length}</span> meetups
          {profile?.location_lat ? " · sorted by distance" : ""}
        </span>
        {upcomingCount === 0 && !showPast && (
          <span className="text-xs text-muted-foreground">
            <button onClick={() => setShowPast(true)} className="text-primary underline">Show past meetups</button>
          </span>
        )}
      </div>

      <div className="px-4 space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="border border-border bg-card rounded-lg p-4 space-y-3 animate-pulse">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-md bg-secondary" />
                    <div className="space-y-1.5">
                      <div className="h-4 w-32 bg-secondary rounded" />
                      <div className="h-3 w-20 bg-secondary rounded" />
                    </div>
                  </div>
                  <div className="h-3 w-12 bg-secondary rounded" />
                </div>
                <div className="flex gap-3">
                  <div className="h-3 w-24 bg-secondary rounded" />
                  <div className="h-3 w-20 bg-secondary rounded" />
                </div>
                <div className="flex justify-between items-center pt-1">
                  <div className="h-3 w-20 bg-secondary rounded" />
                  <div className="h-8 w-16 bg-secondary rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <AnimatePresence>
            {filtered.map((meetup) => (
              <div key={meetup.id} className="relative">
                {meetup.isPast && (
                  <div className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest bg-secondary text-muted-foreground">
                    Past
                  </div>
                )}
                {meetup.distanceKm !== undefined && (
                  <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded text-[10px] font-bold bg-background/80 text-muted-foreground">
                    {meetup.distanceKm < 1
                      ? `${Math.round(meetup.distanceKm * 1000)}m`
                      : `${Math.round(meetup.distanceKm)}km`}
                  </div>
                )}
                <MeetupCard
                  meetup={meetup}
                  onOpen={() => navigate(`/meetup/${meetup.id}`)}
                  onJoin={() => handleJoin(meetup.id)}
                />
              </div>
            ))}
          </AnimatePresence>
        )}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-sm">No meetups found. <button onClick={() => navigate("/create")} className="text-primary underline">Create one!</button></p>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
