import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { CheckCircle2, Star, Flag, Settings, LogOut, Shield, ArrowLeft, UserPlus, UserCheck, Clock, Ban, Edit2, ChevronRight } from "lucide-react";
import VerificationModal from "@/components/VerificationModal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  const [userSports, setUserSports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [friendStatus, setFriendStatus] = useState<"none" | "pending_sent" | "pending_received" | "accepted">("none");
  const [friendshipId, setFriendshipId] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [mutualFriends, setMutualFriends] = useState(0);
  const [blockedUsers, setBlockedUsers] = useState<any[]>([]);
  const [showBlocked, setShowBlocked] = useState(false);
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [selectedRating, setSelectedRating] = useState(0);
  const [submittingRating, setSubmittingRating] = useState(false);
  const isOwnProfile = !userId || userId === myProfile?.id;

  useEffect(() => {
    fetchProfile();
    if (!isOwnProfile) {
      fetchFriendStatus();
      fetchBlockStatus();
      fetchMutualFriends();
    } else {
      fetchBlockedUsers();
    }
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

      const [{ count: meetupCount }, { data: ratings }, { data: sports }] = await Promise.all([
        supabase
          .from("meetup_participants")
          .select("id", { count: "exact", head: true })
          .eq("user_id", targetId),
        supabase.from("ratings").select("rating").eq("reviewed_user_id", targetId),
        supabase
          .from("user_sports")
          .select("activity_id, priority, activities ( name, slug, icon_slug )")
          .eq("user_id", targetId)
          .order("priority", { ascending: true }),
      ]);

      const avgRating =
        ratings && ratings.length > 0
          ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
          : 0;

      setStats({ rating: Math.round(avgRating * 10) / 10, meetups: meetupCount || 0 });
      setUserSports(sports || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const fetchFriendStatus = async () => {
    const targetId = isOwnProfile ? myProfile?.id : userId;
    if (!targetId || !myProfile) return;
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

  const fetchMutualFriends = async () => {
    if (!myProfile || !userId) return;
    // Get my friends
    const [{ data: r1 }, { data: r2 }] = await Promise.all([
      supabase.from("friendships").select("addressee_id").eq("requester_id", myProfile.id).eq("status", "accepted"),
      supabase.from("friendships").select("requester_id").eq("addressee_id", myProfile.id).eq("status", "accepted"),
    ]);
    const myFriendIds = new Set([
      ...(r1 || []).map((f: any) => f.addressee_id),
      ...(r2 || []).map((f: any) => f.requester_id),
    ]);
    // Get their friends
    const [{ data: t1 }, { data: t2 }] = await Promise.all([
      supabase.from("friendships").select("addressee_id").eq("requester_id", userId).eq("status", "accepted"),
      supabase.from("friendships").select("requester_id").eq("addressee_id", userId).eq("status", "accepted"),
    ]);
    const theirFriendIds = new Set([
      ...(t1 || []).map((f: any) => f.addressee_id),
      ...(t2 || []).map((f: any) => f.requester_id),
    ]);
    const mutual = [...myFriendIds].filter((id) => theirFriendIds.has(id)).length;
    setMutualFriends(mutual);
  };

  const fetchBlockedUsers = async () => {
    if (!myProfile) return;
    const { data } = await supabase
      .from("friendships")
      .select("id, addressee_id, profiles!friendships_addressee_id_fkey ( username, profile_image )")
      .eq("requester_id", myProfile.id)
      .eq("status", "blocked");
    setBlockedUsers(data || []);
  };

  const handleUnblock = async (friendshipId: string) => {
    await supabase.from("friendships").delete().eq("id", friendshipId);
    toast.success("User unblocked");
    fetchBlockedUsers();
  };

  const fetchBlockStatus = async () => {
    if (!myProfile || !userId) return;
    const { data } = await supabase
      .from("friendships")
      .select("id, status")
      .eq("requester_id", myProfile.id)
      .eq("addressee_id", userId)
      .eq("status", "blocked")
      .maybeSingle();
    setIsBlocked(!!data);
    if (data) setFriendshipId(data.id);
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

  const handleBlock = async () => {
    if (!myProfile || !profileData) return;
    try {
      if (isBlocked && friendshipId) {
        await supabase.from("friendships").delete().eq("id", friendshipId);
        setIsBlocked(false);
        setFriendshipId(null);
        toast.success("User unblocked");
      } else {
        // Remove any existing friendship first
        if (friendshipId) {
          await supabase.from("friendships").delete().eq("id", friendshipId);
        }
        const { data } = await supabase
          .from("friendships")
          .insert({ requester_id: myProfile.id, addressee_id: profileData.id, status: "blocked" })
          .select("id")
          .single();
        setIsBlocked(true);
        setFriendStatus("none");
        if (data) setFriendshipId(data.id);
        toast.success("User blocked");
      }
    } catch (err: any) {
      toast.error(err.message || "Action failed");
    }
  };

  const handleSubmitRating = async () => {
    if (!myProfile || !profileData || selectedRating === 0) return;
    setSubmittingRating(true);
    try {
      // Upsert: one rating per reviewer per user
      const { error } = await supabase.from("ratings").upsert(
        { reviewer_id: myProfile.id, reviewed_user_id: profileData.id, rating: selectedRating },
        { onConflict: "reviewer_id,reviewed_user_id" }
      );
      if (error) throw error;
      toast.success("Rating submitted!");
      setRatingOpen(false);
      setSelectedRating(0);
      fetchProfile();
    } catch (err: any) {
      toast.error(err.message || "Failed to submit rating");
    } finally {
      setSubmittingRating(false);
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
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" onClick={() => navigate("/profile/edit")}>
              <Edit2 size={18} />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => navigate("/admin")}>
              <Settings size={20} />
            </Button>
          </div>
        )}
      </div>

      <div className="px-4 py-6 space-y-6 max-w-lg mx-auto">
        {/* Avatar + Name */}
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

        {/* Stats */}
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

        {/* Mutual friends */}
        {!isOwnProfile && mutualFriends > 0 && (
          <p className="text-xs text-muted-foreground">
            <span className="text-primary font-bold">{mutualFriends}</span> mutual friend{mutualFriends !== 1 ? "s" : ""}
          </p>
        )}

        {/* Sports */}
        {userSports.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Sports</p>
            <div className="flex flex-wrap gap-2">
              {userSports.map((s: any) => (
                <div key={s.activity_id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary border border-border text-xs font-bold text-foreground">
                  <ActivityIcon activity={s.activities?.slug || ""} iconSlug={s.activities?.icon_slug || undefined} size={14} />
                  {s.activities?.name}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Verification */}
        {profileData.verified_status && (
          <div className="space-y-2">
            <Button variant="outline" className="w-full justify-start gap-3">
              <Shield size={18} />
              Verification: <span className={profileData.verified_status === "verified" ? "text-primary font-bold" : "text-muted-foreground font-bold"}>
                {profileData.verified_status.charAt(0).toUpperCase() + profileData.verified_status.slice(1)}
              </span>
            </Button>
            {isOwnProfile && profileData.verified_status === "pending" && (
              <p className="text-xs text-muted-foreground pl-1">Your verification is under review.</p>
            )}
            {isOwnProfile && (profileData.verified_status === "rejected" || profileData.verified_status === "unverified" || !profileData.verified_status) && (
              <Button
                variant="outline"
                className="w-full justify-start gap-3 text-primary border-primary/30"
                onClick={() => setVerificationOpen(true)}
              >
                <Shield size={18} />
                Get Verified
              </Button>
            )}
          </div>
        )}

        {/* Other user actions */}
        {!isOwnProfile && !isBlocked && (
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
            <Button
              variant="outline"
              className="w-full justify-start gap-3"
              onClick={() => setRatingOpen(true)}
            >
              <Star size={18} />
              Rate This User
            </Button>
            <Button variant="outline" className="w-full justify-start gap-3 text-destructive" onClick={() => navigate(`/report/${profileData.id}`)}>
              <Flag size={18} />
              Report User
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground" onClick={handleBlock}>
              <Ban size={18} />
              Block User
            </Button>
          </div>
        )}

        {!isOwnProfile && isBlocked && (
          <div className="space-y-3">
            <Button variant="outline" className="w-full justify-start gap-3 text-muted-foreground" onClick={handleBlock}>
              <Ban size={18} />
              Unblock User
            </Button>
          </div>
        )}

        {/* Own profile actions */}
        {isOwnProfile && (
          <div className="space-y-3 pt-4">
            {blockedUsers.length > 0 && (
              <div className="space-y-2">
                <button
                  onClick={() => setShowBlocked(!showBlocked)}
                  className="flex items-center justify-between w-full text-xs font-bold uppercase tracking-widest text-muted-foreground"
                >
                  <span>Blocked Users ({blockedUsers.length})</span>
                  <ChevronRight size={14} className={`transition-transform ${showBlocked ? "rotate-90" : ""}`} />
                </button>
                {showBlocked && (
                  <div className="space-y-2">
                    {blockedUsers.map((b: any) => (
                      <div key={b.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
                        <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center text-sm font-bold text-foreground border border-border shrink-0">
                          {(b.profiles?.username)?.[0]?.toUpperCase() || "?"}
                        </div>
                        <p className="font-bold text-foreground text-sm flex-1 truncate">@{b.profiles?.username}</p>
                        <Button variant="ghost" size="sm" className="text-xs" onClick={() => handleUnblock(b.id)}>
                          Unblock
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <Button variant="outline" className="w-full justify-start gap-3 text-destructive" onClick={handleSignOut}>
              <LogOut size={18} />
              Log Out
            </Button>
          </div>
        )}
      </div>

      {/* Rating Dialog */}
      <Dialog open={ratingOpen} onOpenChange={setRatingOpen}>
        <DialogContent className="max-w-sm bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground font-black">RATE @{profileData.username}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">How was your experience with this person?</p>
            <div className="flex justify-center gap-3">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setSelectedRating(star)}
                  className="transition-transform active:scale-90"
                >
                  <Star
                    size={36}
                    className={star <= selectedRating ? "text-yellow-400 fill-yellow-400" : "text-muted-foreground"}
                  />
                </button>
              ))}
            </div>
            {selectedRating > 0 && (
              <p className="text-center text-sm font-bold text-foreground">
                {["", "Poor", "Fair", "Good", "Great", "Excellent"][selectedRating]}
              </p>
            )}
            <Button
              variant="hero"
              size="xl"
              className="w-full"
              disabled={selectedRating === 0 || submittingRating}
              onClick={handleSubmitRating}
            >
              {submittingRating ? "Submitting..." : "SUBMIT RATING"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {isOwnProfile && <BottomNav />}

      {verificationOpen && (
        <VerificationModal
          onClose={() => setVerificationOpen(false)}
          onSubmitted={() => { fetchProfile(); }}
        />
      )}
    </div>
  );
}
