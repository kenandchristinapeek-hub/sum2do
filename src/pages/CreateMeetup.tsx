import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Calendar, MapPin, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ActivityIcon from "@/components/ActivityIcon";

const ACTIVITIES = ["Lifting", "Basketball", "Golf", "Running", "Pickleball"];

export default function CreateMeetup() {
  const navigate = useNavigate();
  const [activity, setActivity] = useState("");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [maxParticipants, setMaxParticipants] = useState("5");
  const [description, setDescription] = useState("");

  const handleCreate = () => {
    // TODO: Supabase insert
    navigate("/");
  };

  return (
    <div className="min-h-svh bg-background">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-black tracking-tight text-foreground">CREATE MEETUP</h1>
      </div>

      <div className="px-4 py-6 space-y-6 max-w-lg mx-auto">
        {/* Activity */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Activity</label>
          <div className="grid grid-cols-3 gap-2">
            {ACTIVITIES.map((act) => (
              <button
                key={act}
                onClick={() => setActivity(act)}
                className={`flex flex-col items-center gap-2 p-3 rounded-lg border transition-all active-press ${
                  activity === act
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-secondary text-muted-foreground"
                }`}
              >
                <ActivityIcon activity={act} size={22} />
                <span className="text-xs font-bold">{act}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Title */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Title</label>
          <Input
            placeholder="e.g. Morning Push/Pull"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-12 bg-secondary border-border text-foreground"
          />
        </div>

        {/* Location */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Location</label>
          <div className="relative">
            <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Gym name or address"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="pl-10 h-12 bg-secondary border-border text-foreground"
            />
          </div>
        </div>

        {/* Date & Time */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Date</label>
            <div className="relative">
              <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="pl-10 h-12 bg-secondary border-border text-foreground"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Time</label>
            <Input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-12 bg-secondary border-border text-foreground"
            />
          </div>
        </div>

        {/* Max Participants */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Max Participants</label>
          <div className="relative">
            <Users size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="number"
              min="2"
              max="50"
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(e.target.value)}
              className="pl-10 h-12 bg-secondary border-border text-foreground"
            />
          </div>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Description</label>
          <Textarea
            placeholder="What should people know?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="bg-secondary border-border text-foreground resize-none"
            rows={3}
          />
        </div>

        <Button variant="hero" size="xl" className="w-full" onClick={handleCreate}>
          CREATE MEETUP
        </Button>
      </div>
    </div>
  );
}
