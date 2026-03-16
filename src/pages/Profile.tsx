import { CheckCircle2, Star, Flag, Settings, LogOut, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import BottomNav from "@/components/BottomNav";
import ActivityIcon from "@/components/ActivityIcon";
import { useNavigate } from "react-router-dom";

const PROFILE = {
  username: "you_athlete",
  bio: "Early morning lifter. Basketball on weekends. No excuses.",
  verified: true,
  rating: 4.7,
  meetupsCompleted: 23,
  redFlags: 0,
  activities: ["Lifting", "Basketball", "Running"],
};

export default function ProfilePage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-svh bg-background pb-20">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tighter text-foreground">PROFILE</h1>
        <Button variant="ghost" size="icon" onClick={() => navigate("/admin")}>
          <Settings size={20} />
        </Button>
      </div>

      <div className="px-4 py-6 space-y-6 max-w-lg mx-auto">
        {/* Avatar + Info */}
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center text-3xl font-black text-foreground border border-border">
            {PROFILE.username[0].toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-xl font-black text-foreground">@{PROFILE.username}</h2>
              {PROFILE.verified && <CheckCircle2 size={18} className="text-primary" />}
            </div>
            <p className="text-sm text-muted-foreground mt-1">{PROFILE.bio}</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Rating", value: `⭐ ${PROFILE.rating}`, icon: Star },
            { label: "Meetups", value: PROFILE.meetupsCompleted.toString(), icon: Shield },
            { label: "Flags", value: PROFILE.redFlags.toString(), icon: Flag },
          ].map((stat) => (
            <div key={stat.label} className="border border-border rounded-lg p-3 bg-card text-center">
              <p className="text-lg font-black font-mono-tabular text-foreground">{stat.value}</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Activities */}
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Activities</p>
          <div className="flex flex-wrap gap-2">
            {PROFILE.activities.map((act) => (
              <span
                key={act}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold"
              >
                <ActivityIcon activity={act} size={13} />
                {act}
              </span>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3 pt-4">
          <Button variant="outline" className="w-full justify-start gap-3">
            <Shield size={18} />
            Verification Status: <span className="text-primary font-bold">Verified</span>
          </Button>
          <Button variant="outline" className="w-full justify-start gap-3 text-destructive">
            <LogOut size={18} />
            Log Out
          </Button>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
