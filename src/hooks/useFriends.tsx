import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface FriendProfile {
  id: string;
  username: string;
  profile_image: string | null;
  bio: string | null;
  verified_status: string | null;
}

interface Friendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: string;
  created_at: string;
  profile: FriendProfile;
}

interface FriendSuggestion {
  profile_id: string;
  username: string;
  profile_image: string | null;
  bio: string | null;
  shared_activities: number;
  distance_km: number | null;
}

export function useFriends() {
  const { profile } = useAuth();
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [pendingReceived, setPendingReceived] = useState<Friendship[]>([]);
  const [pendingSent, setPendingSent] = useState<Friendship[]>([]);
  const [suggestions, setSuggestions] = useState<FriendSuggestion[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFriends = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      // Accepted friends where I'm requester
      const { data: asRequester } = await supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status, created_at")
        .eq("requester_id", profile.id)
        .eq("status", "accepted");

      // Accepted friends where I'm addressee
      const { data: asAddressee } = await supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status, created_at")
        .eq("addressee_id", profile.id)
        .eq("status", "accepted");

      // Pending received
      const { data: received } = await supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status, created_at")
        .eq("addressee_id", profile.id)
        .eq("status", "pending");

      // Pending sent
      const { data: sent } = await supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status, created_at")
        .eq("requester_id", profile.id)
        .eq("status", "pending");

      // Collect profile IDs to fetch
      const profileIds = new Set<string>();
      [...(asRequester || []), ...(sent || [])].forEach(f => profileIds.add(f.addressee_id));
      [...(asAddressee || []), ...(received || [])].forEach(f => profileIds.add(f.requester_id));

      // Fetch all needed profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, profile_image, bio, verified_status")
        .in("id", Array.from(profileIds));

      const profileMap = new Map((profiles || []).map(p => [p.id, p]));

      const mapFriendship = (f: any, otherId: string): Friendship => ({
        ...f,
        profile: profileMap.get(otherId) || { id: otherId, username: "Unknown", profile_image: null, bio: null, verified_status: null },
      });

      setFriends([
        ...(asRequester || []).map(f => mapFriendship(f, f.addressee_id)),
        ...(asAddressee || []).map(f => mapFriendship(f, f.requester_id)),
      ]);
      setPendingReceived((received || []).map(f => mapFriendship(f, f.requester_id)));
      setPendingSent((sent || []).map(f => mapFriendship(f, f.addressee_id)));
    } catch (err) {
      console.error("Error fetching friends:", err);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  const fetchSuggestions = useCallback(async () => {
    if (!profile) return;
    try {
      const { data, error } = await supabase.rpc("get_friend_suggestions", {
        p_profile_id: profile.id,
        p_limit: 10,
      });
      if (error) throw error;
      setSuggestions((data as FriendSuggestion[]) || []);
    } catch (err) {
      console.error("Error fetching suggestions:", err);
    }
  }, [profile]);

  const sendRequest = async (addresseeId: string) => {
    if (!profile) return;
    try {
      const { error } = await supabase.from("friendships").insert({
        requester_id: profile.id,
        addressee_id: addresseeId,
      });
      if (error) throw error;
      toast.success("Friend request sent!");
      await fetchFriends();
      await fetchSuggestions();
    } catch (err: any) {
      toast.error(err.message || "Failed to send request");
    }
  };

  const acceptRequest = async (friendshipId: string) => {
    try {
      const { error } = await supabase
        .from("friendships")
        .update({ status: "accepted", updated_at: new Date().toISOString() })
        .eq("id", friendshipId);
      if (error) throw error;
      toast.success("Friend request accepted!");
      await fetchFriends();
    } catch (err: any) {
      toast.error(err.message || "Failed to accept request");
    }
  };

  const removeFriend = async (friendshipId: string) => {
    try {
      const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
      if (error) throw error;
      toast.success("Friend removed");
      await fetchFriends();
      await fetchSuggestions();
    } catch (err: any) {
      toast.error(err.message || "Failed to remove friend");
    }
  };

  useEffect(() => {
    fetchFriends();
    fetchSuggestions();
  }, [fetchFriends, fetchSuggestions]);

  return {
    friends,
    pendingReceived,
    pendingSent,
    suggestions,
    loading,
    sendRequest,
    acceptRequest,
    removeFriend,
    refresh: () => { fetchFriends(); fetchSuggestions(); },
  };
}
