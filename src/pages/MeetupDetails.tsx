import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Users, MapPin, Clock, CheckCircle2, MessageSquare, Flag, Loader2 } from "lucide-react";
import ActivityIcon from "@/components/ActivityIcon";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export default function MeetupDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [meetup, setMeetup] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [joined, setJoined] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) fetchMeetup();
  }, [id]);

  const fetchMeetup = async () => {
    try {
      const { data, error } = await supabase
        .from("meetups")
        .select(`
          *,
          activities ( name ),
          creator:profiles!meetups_creator_id_fkey ( id, username, verified_status )
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      setMeetup(data);

      // Fetch participants
      const { data: parts } = await supabase
        .from("meetup_participants")
        .select(`*, profile:profiles!meetup_participants_user_id_fkey ( username, verified_status )`)
        .eq("meetup_id", id!);

      setParticipants(parts || []);
      setJoined(!!parts?.find((p: any) => p.user_id === profile?.id));
    } catch (err: any) {
      toast.error("Failed to load meetup");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleJoin = async () => {
    if (!profile || !id) return;
    try {
      if (joined) {
        const { error } = await supabase
          .from("meetup_participants")
          .delete()
          .eq("meetup_id", id)
          .eq("user_id", profile.id);
        if (error) throw error;
        toast.success("Left meetup");
      } else {
        const { error } = await supabase
          .from("meetup_participants")
          .insert({ meetup_id: id, user_id: profile.id });
        if (error) throw error;
        toast.success("Joined meetup!");
      }
      fetchMeetup();
    } catch (err: any) {
      toast.error(err.message || "Failed");
    }
  };

  if (loading) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!meetup) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center text-muted-foreground">
        Meetup not found
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-background">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-black tracking-tight text-foreground">MEETUP</h1>
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="px-4 py-6 space-y-6 max-w-lg mx-auto">
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-full bg-primary/10 flex items-center gap-2">
            <ActivityIcon activity={meetup.activities?.name || ""} size={16} className="text-primary" />
            <span className="text-xs font-bold text-primary uppercase">{meetup.activities?.name}</span>
          </div>
        </div>

        <h2 className="text-3xl font-black tracking-tighter text-foreground">{meetup.title}</h2>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin size={16} className="text-primary" />
            <span>{meetup.location_name}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock size={16} className="text-primary" />
            <span>{new Date(meetup.start_time).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users size={16} className="text-primary" />
            <span className="font-mono-tabular">{participants.length}/{meetup.max_participants} spots filled</span>
          </div>
        </div>

        {meetup.description && (
          <div className="border border-border rounded-lg p-4 bg-card">
            <p className="text-sm text-foreground leading-relaxed">{meetup.description}</p>
          </div>
        )}

        {/* Host */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Hosted by</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate(`/profile/${meetup.creator?.id}`)}>
              <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-sm font-bold text-foreground">
                {meetup.creator?.username?.[0]?.toUpperCase() || "?"}
              </div>
              <div>
                <div className="flex items-center gap-1">
                  <span className="font-bold text-foreground">@{meetup.creator?.username}</span>
                  {meetup.creator?.verified_status === "verified" && <CheckCircle2 size={14} className="text-primary" />}
                </div>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate(`/report/${meetup.creator?.id}`)}>
              <Flag size={14} />
            </Button>
          </div>
        </div>

        {/* Participants */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Squad</p>
          <div className="space-y-2">
            {participants.map((p: any) => (
              <div key={p.id} className="flex items-center gap-2 cursor-pointer" onClick={() => navigate(`/profile/${p.user_id}`)}>
                <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground">
                  {p.profile?.username?.[0]?.toUpperCase() || "?"}
                </div>
                <span className="text-sm font-semibold text-foreground">@{p.profile?.username}</span>
                {p.profile?.verified_status === "verified" && <CheckCircle2 size={12} className="text-primary" />}
              </div>
            ))}
            {participants.length === 0 && <p className="text-xs text-muted-foreground">No one yet. Be the first!</p>}
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            variant={joined ? "secondary" : "hero"}
            size="xl"
            className="flex-1"
            onClick={handleToggleJoin}
            disabled={!joined && participants.length >= meetup.max_participants}
          >
            {joined ? "LEAVE" : participants.length >= meetup.max_participants ? "FULL" : "JOIN MEETUP"}
          </Button>
          <Button variant="outline" size="xl" onClick={() => navigate(`/chat/${meetup.id}`)}>
            <MessageSquare size={20} />
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
