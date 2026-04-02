import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion } from "framer-motion";
import { MapPin, Check, Loader2, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ActivityIcon from "@/components/ActivityIcon";
import LiveCamera from "@/components/LiveCamera";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Activity {
  id: string;
  name: string;
  slug: string;
  icon_slug: string | null;
}


export default function ProfileSetup() {
  const [step, setStep] = useState(0);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [sportSearch, setSportSearch] = useState("");
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();

  useEffect(() => {
    supabase.from("activities").select("*").order("name").then(({ data }) => {
      if (data) setActivities(data as Activity[]);
    }).catch(() => {});
  }, []);

  const handlePhotoCapture = (blob: Blob, previewUrl: string) => {
    setPhotoBlob(blob);
    setPhotoPreview(previewUrl);
    // Auto-advance to next step after capture
    setStep((s) => s + 1);
  };

  const filteredActivities = activities.filter(a =>
    a.name.toLowerCase().includes(sportSearch.toLowerCase())
  );

  const handleFinish = async () => {
    if (!user) return;
    setSaving(true);
    try {
      let profileImageUrl: string | null = null;

      if (photoBlob) {
        const path = `${user.id}/profile.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(path, photoBlob, { upsert: true, contentType: "image/jpeg" });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
        profileImageUrl = urlData.publicUrl + `?t=${Date.now()}`;
      }

      let lat: number | null = null;
      let lng: number | null = null;
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 })
        );
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch {}

      const { error } = await supabase
        .from("profiles")
        .update({
          username: username || undefined,
          bio,
          profile_image: profileImageUrl,
          location_lat: lat,
          location_lng: lng,
        })
        .eq("user_id", user.id);

      if (error) throw error;

      // Save selected sports
      if (selected.length > 0) {
        // Get profile id
        const { data: prof } = await supabase
          .from("profiles")
          .select("id")
          .eq("user_id", user.id)
          .single();

        if (prof) {
          const rows = selected.map((actId, i) => ({
            user_id: prof.id,
            activity_id: actId,
            priority: i,
          }));
          await supabase.from("user_sports").insert(rows);
        }
      }

      await refreshProfile();
      toast.success("You're all set! Find a meetup or create your own.");
      navigate("/");
    } catch (err: any) {
      toast.error(err.message || "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const toggleSport = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]);
  };

  const steps = [
    // Step 0: Username + Bio
    <motion.div key="info" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">WHO ARE YOU?</h2>
        <p className="text-sm text-muted-foreground">Pick a handle. Make it count.</p>
      </div>
      <Input placeholder="@username" value={username} onChange={(e) => setUsername(e.target.value)} className="h-12 bg-secondary border-border text-foreground text-lg" />
      <Textarea placeholder="Short bio — what's your sport?" value={bio} onChange={(e) => setBio(e.target.value)} className="bg-secondary border-border text-foreground resize-none" rows={3} />
    </motion.div>,
    // Step 1: Photo (live camera only — no camera roll)
    <motion.div key="photo" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">SHOW YOUR FACE</h2>
        <p className="text-sm text-muted-foreground">Take a live photo. No pictures from your camera roll.</p>
      </div>
      {photoPreview ? (
        <div className="space-y-3">
          <div className="aspect-square rounded-2xl overflow-hidden border border-border">
            <img src={photoPreview} alt="Profile" className="w-full h-full object-cover" />
          </div>
          <button
            onClick={() => { setPhotoBlob(null); setPhotoPreview(null); }}
            className="w-full py-2.5 rounded-xl border border-border text-sm font-bold text-muted-foreground hover:text-foreground transition-colors"
          >
            Retake Photo
          </button>
        </div>
      ) : (
        <LiveCamera
          onCapture={handlePhotoCapture}
          hint="Center your face in the oval and tap Take Photo"
        />
      )}
    </motion.div>,
    // Step 2: Activities (expanded, searchable)
    <motion.div key="activities" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">WHAT'S YOUR SPORT?</h2>
        <p className="text-sm text-muted-foreground">Select all that apply. Drag to prioritize later.</p>
      </div>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search sports..."
          value={sportSearch}
          onChange={(e) => setSportSearch(e.target.value)}
          className="pl-9 h-10 bg-secondary border-border text-foreground"
        />
      </div>
      {selected.length > 0 && (
        <p className="text-xs text-primary font-bold">{selected.length} selected</p>
      )}
      <div className="grid grid-cols-2 gap-2 max-h-[280px] overflow-y-auto pr-1">
        {filteredActivities.map((act) => {
          const isSelected = selected.includes(act.id);
          return (
            <button
              key={act.id}
              onClick={() => toggleSport(act.id)}
              className={`flex items-center gap-2 p-3 rounded-lg border transition-all active-press text-left ${
                isSelected
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-secondary text-muted-foreground"
              }`}
            >
              <ActivityIcon activity={act.slug} iconSlug={act.icon_slug || undefined} size={18} />
              <span className="text-xs font-bold truncate flex-1">{act.name}</span>
              {isSelected && <Check size={14} className="shrink-0" />}
            </button>
          );
        })}
      </div>
    </motion.div>,
    // Step 3: Location
    <motion.div key="location" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">DROP YOUR PIN</h2>
        <p className="text-sm text-muted-foreground">We need your location to find nearby meetups.</p>
      </div>
      <Button variant="outline" size="lg" className="w-full h-14 gap-3">
        <MapPin size={20} className="text-primary" />
        Location will be requested on save
      </Button>
    </motion.div>,
  ];

  return (
    <div className="min-h-svh bg-background flex flex-col px-6 py-8">
      <div className="flex gap-2 mb-8">
        {steps.map((_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= step ? "bg-primary" : "bg-secondary"}`} />
        ))}
      </div>

      <div className="flex-1 flex flex-col justify-center max-w-sm mx-auto w-full">
        {steps[step]}
      </div>

      <div className="max-w-sm mx-auto w-full pt-6">
        <Button
          variant="hero"
          size="xl"
          className="w-full"
          disabled={saving || (step === 1 && !photoPreview)}
          onClick={() => {
            if (step < steps.length - 1) setStep(step + 1);
            else handleFinish();
          }}
        >
          {saving ? <Loader2 className="animate-spin" /> : step < steps.length - 1 ? "NEXT" : "LET'S GO"}
        </Button>
      </div>
    </div>
  );
}
