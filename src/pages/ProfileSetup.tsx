import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion } from "framer-motion";
import { Camera, MapPin, Check, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ActivityIcon from "@/components/ActivityIcon";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const ACTIVITIES = ["Lifting", "Basketball", "Golf", "Running", "Pickleball"];

export default function ProfileSetup() {
  const [step, setStep] = useState(0);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleFinish = async () => {
    if (!user) return;
    setSaving(true);
    try {
      let profileImageUrl: string | null = null;

      // Upload photo if selected
      if (photoFile) {
        const ext = photoFile.name.split(".").pop();
        const path = `${user.id}/profile.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(path, photoFile, { upsert: true });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
        profileImageUrl = urlData.publicUrl;
      }

      // Request location
      let lat: number | null = null;
      let lng: number | null = null;
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 })
        );
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch {
        // Location denied — that's OK
      }

      // Update profile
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

      await refreshProfile();
      toast.success("Profile set up!");
      navigate("/");
    } catch (err: any) {
      toast.error(err.message || "Failed to save profile");
    } finally {
      setSaving(false);
    }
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
    // Step 1: Photo
    <motion.div key="photo" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">SHOW YOUR FACE</h2>
        <p className="text-sm text-muted-foreground">Real photos only. No fake profiles.</p>
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
      <button
        onClick={() => fileRef.current?.click()}
        className="w-full aspect-square max-w-[200px] mx-auto rounded-2xl border-2 border-dashed border-border bg-secondary flex flex-col items-center justify-center gap-3 text-muted-foreground hover:border-primary hover:text-primary transition-colors overflow-hidden"
      >
        {photoPreview ? (
          <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
        ) : (
          <>
            <Camera size={40} />
            <span className="text-sm font-semibold">Upload Photo</span>
          </>
        )}
      </button>
    </motion.div>,
    // Step 2: Activities
    <motion.div key="activities" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">WHAT'S YOUR SPORT?</h2>
        <p className="text-sm text-muted-foreground">Select all that apply.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {ACTIVITIES.map((act) => {
          const isSelected = selected.includes(act);
          return (
            <button
              key={act}
              onClick={() => setSelected((prev) => isSelected ? prev.filter((a) => a !== act) : [...prev, act])}
              className={`flex items-center gap-3 p-4 rounded-lg border transition-all active-press ${isSelected ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}
            >
              <ActivityIcon activity={act} size={20} />
              <span className="text-sm font-bold">{act}</span>
              {isSelected && <Check size={16} className="ml-auto" />}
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
      {/* Progress */}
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
          disabled={saving}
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
