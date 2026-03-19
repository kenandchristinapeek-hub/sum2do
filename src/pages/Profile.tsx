import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { CheckCircle2, Star, Flag, Settings, LogOut, Shield, ArrowLeft, UserPlus, UserCheck, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import BottomNav from "@/components/BottomNav";
import ActivityIcon from "@/components/ActivityIcon";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export default function ProfilePage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { profile: myProfile, signOut } = useAuth();
  const [profileData, setProfileData] = useState<any>(null);
  const [stats, setStats] = useState({ rating: 0, meetups: 0 });
  const [loading, setLoading] = useState(true);
  const [friendStatus, setFriendStatus] = useState<"none" | "pending_sent" | "pending_received" | "accepted">("none");
  const [friendshipId, setFriendshipId] = useState<string | null>(null);
  const isOwnProfile = !userId || userId === myProfile?.id;

  useEffect(() => {
    fetchProfile();
    if (!isOwnProfile) fetchFriendStatus();
  }, [userId, myProfile]);

  const fetchProfile = async () => {
    const targetId = isOwnProfile ? myProfile?.id : userId;
    if (!targetId) return;

    try {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", targetId)
        .single();
      setProfileData(data);

      // Get meetup count
      const { count: meetupCount } = await supabase
        .from("meetup_participants")
        .select("id", { count: "exact", head: true })
        .eq("user_id", targetId);

      // Get average rating
      const { data: ratings } = await supabase
        .from("ratings")
        .select("rating")
        .eq("reviewed_user_id", targetId);

      const avgRating = ratings && ratings.length > 0
        ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
        : 0;

      setStats({ rating: Math.round(avgRating * 10) / 10, meetups: meetupCount || 0 });
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const fetchFriendStatus = async () => {
    const targetId = isOwnProfile ? myProfile?.id : userId;
    if (!targetId || !myProfile) return;
    // Check if friendship exists
    const { data: f1 } = await supabase
      .from("friendships")
      .select("id, status, requester_id")
      .or(`and(requester_id.eq.${myProfile.id},addressee_id.eq.${targetId}),and(requester_id.eq.${targetId},addressee_id.eq.${myProfile.id})`)
      .maybeSingle();
    if (f1) {
      setFriendshipId(f1.id);
      if (f1.status === "accepted") setFriendStatus("accepted");
      else if (f1.requester_id === myProfile.id) setFriendStatus("pending_sent");
      else setFriendStatus("pending_received");
    } else {
      setFriendStatus("none");
      setFriendshipId(null);
    }
  };

  const handleFriendAction = async () => {
    if (!myProfile || !profileData) return;
    try {
      if (friendStatus === "none") {
        await supabase.from("friendships").insert({ requester_id: myProfile.id, addressee_id: profileData.id });
        toast.success("Friend request sent!");
      } else if (friendStatus === "pending_received" && friendshipId) {
        await supabase.from("friendships").update({ status: "accepted", updated_at: new Date().toISOString() }).eq("id", friendshipId);
        toast.success("Friend request accepted!");
      } else if (friendshipId) {
        await supabase.from("friendships").delete().eq("id", friendshipId);
        toast.success("Removed");
      }
      await fetchFriendStatus();
    } catch (err: any) {
      toast.error(err.message || "Action failed");
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  if (loading) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!profileData) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center text-muted-foreground">
        Profile not found
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-background pb-20">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center justify-between">
        {!isOwnProfile ? (
          <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
            <ArrowLeft size={22} />
          </button>
        ) : (
          <h1 className="text-2xl font-black tracking-tighter text-foreground">PROFILE</h1>
        )}
        {isOwnProfile && (
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin")}>
            <Settings size={20} />
          </Button>
        )}
      </div>

      <div className="px-4 py-6 space-y-6 max-w-lg mx-auto">
        <div className="flex items-center gap-4">
          {profileData.profile_image ? (
            <img src={profileData.profile_image} alt="" className="w-20 h-20 rounded-2xl object-cover border border-border" />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center text-3xl font-black text-foreground border border-border">
              {profileData.username?.[0]?.toUpperCase() || "?"}
            </div>
          )}
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-xl font-black text-foreground">@{profileData.username}</h2>
              {profileData.verified_status === "verified" && <CheckCircle2 size={18} className="text-primary" />}
            </div>
            <p className="text-sm text-muted-foreground mt-1">{profileData.bio || "No bio yet"}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Rating", value: stats.rating ? `⭐ ${stats.rating}` : "—" },
            { label: "Meetups", value: stats.meetups.toString() },
            { label: "Flags", value: (profileData.red_flags || 0).toString() },
          ].map((stat) => (
            <div key={stat.label} className="border border-border rounded-lg p-3 bg-card text-center">
              <p className="text-lg font-black font-mono-tabular text-foreground">{stat.value}</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>

        {profileData.verified_status && (
          <div className="space-y-3">
            <Button variant="outline" className="w-full justify-start gap-3">
              <Shield size={18} />
              Verification: <span className={profileData.verified_status === "verified" ? "text-primary font-bold" : "text-muted-foreground font-bold"}>
                {profileData.verified_status.charAt(0).toUpperCase() + profileData.verified_status.slice(1)}
              </span>
            </Button>
          </div>
        )}

        {!isOwnProfile && (
          <div className="space-y-3">
            <Button
              variant={friendStatus === "accepted" ? "outline" : "default"}
              className="w-full justify-start gap-3"
              onClick={handleFriendAction}
            >
              {friendStatus === "none" && <><UserPlus size={18} /> Add Friend</>}
              {friendStatus === "pending_sent" && <><Clock size={18} /> Request Sent</>}
              {friendStatus === "pending_received" && <><UserCheck size={18} /> Accept Request</>}
              {friendStatus === "accepted" && <><UserCheck size={18} className="text-primary" /> Friends</>}
            </Button>
            <Button variant="outline" className="w-full justify-start gap-3 text-destructive" onClick={() => navigate(`/report/${profileData.id}`)}>
              <Flag size={18} />
              Report User
            </Button>
          </div>
        )}

        {isOwnProfile && (
          <div className="space-y-3 pt-4">
            <Button variant="outline" className="w-full justify-start gap-3 text-destructive" onClick={handleSignOut}>
              <LogOut size={18} />
              Log Out
            </Button>
          </div>
        )}
      </div>

      {isOwnProfile && <BottomNav />}
    </div>
  );
}
