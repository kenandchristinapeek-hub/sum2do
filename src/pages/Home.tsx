import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, SlidersHorizontal, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import BottomNav from "@/components/BottomNav";
import MeetupCard, { type Meetup } from "@/components/MeetupCard";
import ActivityIcon from "@/components/ActivityIcon";
import { useNavigate } from "react-router-dom";

const ACTIVITIES = ["All", "Lifting", "Basketball", "Golf", "Running", "Pickleball"];

const MOCK_MEETUPS: Meetup[] = [
  {
    id: "1",
    title: "Morning Push/Pull",
    activity: "Lifting",
    location_name: "Gold's Gym Downtown",
    start_time: new Date(Date.now() + 3600000 * 4).toISOString(),
    participants: 3,
    max_participants: 5,
    creator: { username: "ironmike", verified: true },
    description: "Heavy compound movements. Intermediate+. Let's get after it.",
  },
  {
    id: "2",
    title: "5v5 Pickup Game",
    activity: "Basketball",
    location_name: "Central Park Courts",
    start_time: new Date(Date.now() + 3600000 * 6).toISOString(),
    participants: 7,
    max_participants: 10,
    creator: { username: "hoopking", verified: true },
  },
  {
    id: "3",
    title: "Sunrise 10K",
    activity: "Running",
    location_name: "Riverside Trail",
    start_time: new Date(Date.now() + 3600000 * 14).toISOString(),
    participants: 4,
    max_participants: 8,
    creator: { username: "pacequeen", verified: false },
  },
  {
    id: "4",
    title: "Pickleball Doubles",
    activity: "Pickleball",
    location_name: "Rec Center Courts",
    start_time: new Date(Date.now() + 3600000 * 24).toISOString(),
    participants: 2,
    max_participants: 4,
    creator: { username: "dinker99", verified: true },
  },
  {
    id: "5",
    title: "Par 3 Scramble",
    activity: "Golf",
    location_name: "Pine Valley Links",
    start_time: new Date(Date.now() + 3600000 * 48).toISOString(),
    participants: 1,
    max_participants: 4,
    creator: { username: "birdieman", verified: false },
  },
];

export default function HomePage() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  const filtered = MOCK_MEETUPS.filter((m) => {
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

        {/* Search */}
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

        {/* Activity Filters */}
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-hide">
          {ACTIVITIES.map((act) => (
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

      {/* Stats */}
      <div className="px-4 py-3 flex items-center gap-4">
        <span className="text-xs text-muted-foreground">
          <span className="font-mono-tabular text-foreground font-bold">{filtered.length}</span> meetups nearby
        </span>
      </div>

      {/* Meetup List */}
      <div className="px-4 space-y-3">
        <AnimatePresence>
          {filtered.map((meetup) => (
            <MeetupCard
              key={meetup.id}
              meetup={meetup}
              onOpen={() => navigate(`/meetup/${meetup.id}`)}
              onJoin={() => navigate(`/meetup/${meetup.id}`)}
            />
          ))}
        </AnimatePresence>
        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-sm">No meetups found. Create one!</p>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
