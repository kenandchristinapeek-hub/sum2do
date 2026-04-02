import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Camera, Check, Loader2, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ActivityIcon from "@/components/ActivityIcon";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Activity {
  id: string;
  name: string;
  slug: string;
  icon_slug: string | null;
}

async function compressImage(file: File, maxPx = 800): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.82);
    };
    img.src = url;
  });
}

export default function EditProfile() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sportSearch, setSportSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username || "");
      setBio(profile.bio || "");
      setPhotoPreview(profile.profile_image || null);
    }
    supabase.from("activities").select("*").order("name").then(({ data }) => {
      if (data) setActivities(data as Activity[]);
    }).catch(() => {});
  }, [profile]);

  // Load existing sports selections
  useEffect(() => {
    if (!profile) return;
    supabase
      .from("user_sports")
      .select("activity_id")
      .eq("user_id", profile.id)
      .then(({ data }) => {
        if (data) setSelected(data.map((s: any) => s.activity_id));
      })
      .catch(() => {});
  }, [profile]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const toggleSport = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  };

  const filteredActivities = activities.filter((a) =>
    a.name.toLowerCase().includes(sportSearch.toLowerCase())
  );

  const handleSave = async () => {
    if (!user || !profile) return;
    if (!username.trim()) return toast.error("Username is required");
    setSaving(true);
    try {
      let profileImageUrl = profile.profile_image;

      if (photoFile) {
        const compressed = await compressImage(photoFile);
        const ext = "jpg";
        const path = `${user.id}/profile.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(path, compressed, { upsert: true, contentType: "image/jpeg" });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
        profileImageUrl = urlData.publicUrl + `?t=${Date.now()}`;
      }

      const { error: profileError } = await supabase
        .from("profiles")
        .update({ username: username.trim(), bio: bio.trim(), profile_image: profileImageUrl })
        .eq("user_id", user.id);
      if (profileError) throw profileError;

      // Sync sports: delete all then re-insert
      await supabase.from("user_sports").delete().eq("user_id", profile.id);
      if (selected.length > 0) {
        await supabase.from("user_sports").insert(
          selected.map((actId, i) => ({ user_id: profile.id, activity_id: actId, priority: i }))
        );
      }

      await refreshProfile();
      toast.success("Profile updated!");
      navigate("/profile");
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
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
        <h1 className="text-lg font-black tracking-tight text-foreground">EDIT PROFILE</h1>
      </div>

      <div className="px-4 py-6 space-y-6 max-w-lg mx-auto">
        {/* Photo */}
        <div className="flex flex-col items-center gap-3">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
          <button
            onClick={() => fileRef.current?.click()}
            className="relative w-24 h-24 rounded-2xl border-2 border-dashed border-border bg-secondary overflow-hidden hover:border-primary transition-colors"
          >
            {photoPreview ? (
              <img src={photoPreview} alt="" className="w-full h-full object-cover" />
            ) : (
              <Camera size={28} className="absolute inset-0 m-auto text-muted-foreground" />
            )}
          </button>
          <p className="text-xs text-muted-foreground">Tap to change photo</p>
        </div>

        {/* Username */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Username</label>
          <Input
            placeholder="@username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-12 bg-secondary border-border text-foreground"
          />
        </div>

        {/* Bio */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Bio</label>
          <Textarea
            placeholder="What's your sport?"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="bg-secondary border-border text-foreground resize-none"
            rows={3}
          />
        </div>

        {/* Sports */}
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Sports {selected.length > 0 && <span className="text-primary">({selected.length} selected)</span>}
          </label>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search sports..."
              value={sportSearch}
              onChange={(e) => setSportSearch(e.target.value)}
              className="pl-9 h-10 bg-secondary border-border text-foreground"
            />
          </div>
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
        </div>

        <Button variant="hero" size="xl" className="w-full" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : "SAVE CHANGES"}
        </Button>
      </div>
    </div>
  );
}
