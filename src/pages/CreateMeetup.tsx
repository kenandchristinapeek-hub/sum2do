import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Calendar, MapPin, Users, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ActivityIcon from "@/components/ActivityIcon";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Activity {
  id: string;
  name: string;
  slug: string;
}

export default function CreateMeetup() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activityId, setActivityId] = useState("");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [maxParticipants, setMaxParticipants] = useState("5");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("activities").select("*").then(({ data }) => {
      if (data) setActivities(data);
    }).catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!profile) return toast.error("Profile not loaded");
    if (!activityId || !title || !location || !date || !time) {
      return toast.error("Fill in all required fields");
    }
    setSaving(true);
    try {
      const startTime = new Date(`${date}T${time}`).toISOString();
      const endTimeISO = endTime ? new Date(`${date}T${endTime}`).toISOString() : null;

      // Try to get user's location for the meetup coordinates
      let lat = 0, lng = 0;
      if (profile.location_lat && profile.location_lng) {
        lat = profile.location_lat;
        lng = profile.location_lng;
      }

      const { data, error } = await supabase
        .from("meetups")
        .insert({
          activity_id: activityId,
          creator_id: profile.id,
          title,
          description,
          location_name: location,
          latitude: lat,
          longitude: lng,
          start_time: startTime,
          end_time: endTimeISO,
          max_participants: parseInt(maxParticipants),
        })
        .select()
        .single();

      if (error) throw error;

      // Auto-join creator as participant
      await supabase.from("meetup_participants").insert({
        meetup_id: data.id,
        user_id: profile.id,
      });

      toast.success("Meetup created!");
      navigate(`/meetup/${data.id}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to create meetup");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-svh bg-background">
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
            {activities.map((act) => (
              <button
                key={act.id}
                onClick={() => setActivityId(act.id)}
                className={`flex flex-col items-center gap-2 p-3 rounded-lg border transition-all active-press ${
                  activityId === act.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-secondary text-muted-foreground"
                }`}
              >
                <ActivityIcon activity={act.name} size={22} />
                <span className="text-xs font-bold">{act.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Title</label>
          <Input placeholder="e.g. Morning Push/Pull" value={title} onChange={(e) => setTitle(e.target.value)} className="h-12 bg-secondary border-border text-foreground" />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Location</label>
          <div className="relative">
            <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Gym name or address" value={location} onChange={(e) => setLocation(e.target.value)} className="pl-10 h-12 bg-secondary border-border text-foreground" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Date</label>
            <div className="relative">
              <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="pl-10 h-12 bg-secondary border-border text-foreground" />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Start Time</label>
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-12 bg-secondary border-border text-foreground" />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">End Time <span className="text-muted-foreground/50 normal-case font-normal">(optional)</span></label>
          <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="h-12 bg-secondary border-border text-foreground" />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Max Participants</label>
          <div className="relative">
            <Users size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input type="number" min="2" max="50" value={maxParticipants} onChange={(e) => setMaxParticipants(e.target.value)} className="pl-10 h-12 bg-secondary border-border text-foreground" />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Description</label>
          <Textarea placeholder="What should people know?" value={description} onChange={(e) => setDescription(e.target.value)} className="bg-secondary border-border text-foreground resize-none" rows={3} />
        </div>

        <Button variant="hero" size="xl" className="w-full" onClick={handleCreate} disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : "CREATE MEETUP"}
        </Button>
      </div>
    </div>
  );
}
