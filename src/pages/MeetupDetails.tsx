import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Users, MapPin, Clock, CheckCircle2, MessageSquare, Flag, Loader2, Edit2, Trash2, Star } from "lucide-react";
import ActivityIcon from "@/components/ActivityIcon";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function MeetupDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [meetup, setMeetup] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [joined, setJoined] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMaxParticipants, setEditMaxParticipants] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [ratingTarget, setRatingTarget] = useState<any>(null);
  const [selectedRating, setSelectedRating] = useState(0);
  const [submittingRating, setSubmittingRating] = useState(false);

  useEffect(() => {
    if (id) fetchMeetup();
  }, [id]);

  const fetchMeetup = async () => {
    try {
      const { data, error } = await supabase
        .from("meetups")
        .select(`*, activities ( name ), creator:profiles!meetups_creator_id_fkey ( id, username, verified_status )`)
        .eq("id", id)
        .single();
      if (error) throw error;
      setMeetup(data);
      setEditTitle(data.title);
      setEditLocation(data.location_name);
      setEditDescription(data.description || "");
      setEditMaxParticipants(String(data.max_participants));

      const { data: parts } = await supabase
        .from("meetup_participants")
        .select(`*, profile:profiles!meetup_participants_user_id_fkey ( id, username, verified_status, profile_image )`)
        .eq("meetup_id", id!);
      setParticipants(parts || []);
      setJoined(!!parts?.find((p: any) => p.user_id === profile?.id));
    } catch {
      toast.error("Failed to load meetup");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleJoin = async () => {
    if (!profile || !id) return;
    try {
      if (joined) {
        const { error } = await supabase.from("meetup_participants").delete().eq("meetup_id", id).eq("user_id", profile.id);
        if (error) throw error;
        toast.success("Left meetup");
      } else {
        const { error } = await supabase.from("meetup_participants").insert({ meetup_id: id, user_id: profile.id });
        if (error) throw error;
        toast.success("Joined meetup!");
      }
      fetchMeetup();
    } catch (err: any) {
      toast.error(err.message || "Failed");
    }
  };

  const handleEditSave = async () => {
    if (!id) return;
    setEditSaving(true);
    try {
      const { error } = await supabase
        .from("meetups")
        .update({
          title: editTitle,
          location_name: editLocation,
          description: editDescription,
          max_participants: parseInt(editMaxParticipants),
        })
        .eq("id", id);
      if (error) throw error;
      toast.success("Meetup updated!");
      setEditOpen(false);
      fetchMeetup();
    } catch (err: any) {
      toast.error(err.message || "Failed to update");
    } finally {
      setEditSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!id) return;
    const { error } = await supabase.from("meetups").update({ is_active: false } as any).eq("id", id);
    if (error) { toast.error("Failed to cancel meetup"); return; }
    toast.success("Meetup cancelled");
    navigate("/");
  };

  const handleRateParticipant = async () => {
    if (!profile || !ratingTarget || selectedRating === 0) return;
    setSubmittingRating(true);
    try {
      const { error } = await supabase.from("ratings").upsert(
        { reviewer_id: profile.id, reviewed_user_id: ratingTarget.profile.id, rating: selectedRating },
        { onConflict: "reviewer_id,reviewed_user_id" }
      );
      if (error) throw error;
      toast.success(`Rated @${ratingTarget.profile.username}!`);
      setRateOpen(false);
      setSelectedRating(0);
      setRatingTarget(null);
    } catch (err: any) {
      toast.error(err.message || "Failed to submit rating");
    } finally {
      setSubmittingRating(false);
    }
  };

  const isCreator = profile && meetup && profile.id === meetup.creator?.id;
  const isPast = meetup && new Date(meetup.start_time) < new Date();
  const otherParticipants = participants.filter((p: any) => p.user_id !== profile?.id);

  if (loading) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!meetup) {
    return (
      <div className="min-h-svh bg-background flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <p>Meetup not found</p>
        <Button variant="outline" size="sm" onClick={() => navigate("/")}>Go Home</Button>
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-background">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
            <ArrowLeft size={22} />
          </button>
          <h1 className="text-lg font-black tracking-tight text-foreground">MEETUP</h1>
        </div>
        {isCreator && (
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" onClick={() => setEditOpen(true)}>
              <Edit2 size={18} />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="text-destructive">
                  <Trash2 size={18} />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancel this meetup?</AlertDialogTitle>
                  <AlertDialogDescription>It will be removed from the feed. This cannot be undone.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep It</AlertDialogCancel>
                  <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={handleCancel}>Cancel Meetup</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="px-4 py-6 space-y-6 max-w-lg mx-auto">
        {isPast && (
          <div className="px-3 py-2 rounded-lg bg-secondary border border-border text-xs text-muted-foreground font-semibold text-center">
            This meetup has ended
          </div>
        )}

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
            <span>
              {new Date(meetup.start_time).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              {meetup.end_time && (
                <> – {new Date(meetup.end_time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</>
              )}
            </span>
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

        {/* Squad */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Squad</p>
          <div className="space-y-2">
            {participants.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 cursor-pointer flex-1 min-w-0" onClick={() => navigate(`/profile/${p.user_id}`)}>
                  <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground shrink-0 overflow-hidden">
                    {p.profile?.profile_image
                      ? <img src={p.profile.profile_image} alt="" className="w-full h-full object-cover" />
                      : p.profile?.username?.[0]?.toUpperCase() || "?"
                    }
                  </div>
                  <span className="text-sm font-semibold text-foreground truncate">@{p.profile?.username}</span>
                  {p.profile?.verified_status === "verified" && <CheckCircle2 size={12} className="text-primary shrink-0" />}
                </div>
                {isPast && joined && p.user_id !== profile?.id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-primary shrink-0"
                    onClick={() => { setRatingTarget(p); setSelectedRating(0); setRateOpen(true); }}
                  >
                    <Star size={12} className="mr-1" /> Rate
                  </Button>
                )}
              </div>
            ))}
            {participants.length === 0 && <p className="text-xs text-muted-foreground">No one yet. Be the first!</p>}
          </div>
        </div>

        {/* Post-meetup rating prompt */}
        {isPast && joined && otherParticipants.length > 0 && (
          <div className="border border-primary/30 rounded-lg p-4 bg-primary/5 space-y-2">
            <p className="text-sm font-bold text-foreground">How was it?</p>
            <p className="text-xs text-muted-foreground">Rate your squad — tap the ⭐ next to each person above.</p>
          </div>
        )}

        {!isPast && (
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
        )}

        {isPast && (
          <Button variant="outline" size="xl" className="w-full" onClick={() => navigate(`/chat/${meetup.id}`)}>
            <MessageSquare size={20} className="mr-2" /> View Chat
          </Button>
        )}
      </motion.div>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-sm bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground font-black">EDIT MEETUP</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Title</label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="bg-secondary border-border text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Location</label>
              <Input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} className="bg-secondary border-border text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Max Participants</label>
              <Input type="number" min="2" max="100" value={editMaxParticipants} onChange={(e) => setEditMaxParticipants(e.target.value)} className="bg-secondary border-border text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Description</label>
              <Textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} className="bg-secondary border-border text-foreground resize-none" rows={3} />
            </div>
            <Button variant="hero" size="xl" className="w-full" onClick={handleEditSave} disabled={editSaving}>
              {editSaving ? <Loader2 className="animate-spin" /> : "SAVE CHANGES"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rate Participant Dialog */}
      <Dialog open={rateOpen} onOpenChange={setRateOpen}>
        <DialogContent className="max-w-sm bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground font-black">RATE @{ratingTarget?.profile?.username}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">How was your experience with this person?</p>
            <div className="flex justify-center gap-3">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} onClick={() => setSelectedRating(star)} className="transition-transform active:scale-90">
                  <Star size={36} className={star <= selectedRating ? "text-yellow-400 fill-yellow-400" : "text-muted-foreground"} />
                </button>
              ))}
            </div>
            {selectedRating > 0 && (
              <p className="text-center text-sm font-bold text-foreground">
                {["", "Poor", "Fair", "Good", "Great", "Excellent"][selectedRating]}
              </p>
            )}
            <Button variant="hero" size="xl" className="w-full" disabled={selectedRating === 0 || submittingRating} onClick={handleRateParticipant}>
              {submittingRating ? "Submitting..." : "SUBMIT RATING"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
