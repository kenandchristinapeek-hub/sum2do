
-- Friendships table
CREATE TABLE public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(requester_id, addressee_id),
  CHECK (requester_id != addressee_id)
);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

-- Everyone can see accepted friendships
CREATE POLICY "Users can view own friendships"
ON public.friendships FOR SELECT TO authenticated
USING (
  auth.uid() IN (
    SELECT user_id FROM profiles WHERE id = requester_id
    UNION
    SELECT user_id FROM profiles WHERE id = addressee_id
  )
);

-- Users can send friend requests
CREATE POLICY "Users can send friend requests"
ON public.friendships FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = (SELECT user_id FROM profiles WHERE id = requester_id)
);

-- Users can update friendships they are part of (accept/block)
CREATE POLICY "Users can update own friendships"
ON public.friendships FOR UPDATE TO authenticated
USING (
  auth.uid() IN (
    SELECT user_id FROM profiles WHERE id = requester_id
    UNION
    SELECT user_id FROM profiles WHERE id = addressee_id
  )
);

-- Users can delete friendships they are part of
CREATE POLICY "Users can delete own friendships"
ON public.friendships FOR DELETE TO authenticated
USING (
  auth.uid() IN (
    SELECT user_id FROM profiles WHERE id = requester_id
    UNION
    SELECT user_id FROM profiles WHERE id = addressee_id
  )
);

-- Function to get friend suggestions based on shared activities
CREATE OR REPLACE FUNCTION public.get_friend_suggestions(p_profile_id uuid, p_limit int DEFAULT 10)
RETURNS TABLE(profile_id uuid, username text, profile_image text, bio text, shared_activities bigint, distance_km double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT 
    p.id as profile_id,
    p.username,
    p.profile_image,
    p.bio,
    COUNT(DISTINCT us2.activity_id) as shared_activities,
    CASE 
      WHEN me.location_lat IS NOT NULL AND p.location_lat IS NOT NULL THEN
        6371 * acos(
          cos(radians(me.location_lat)) * cos(radians(p.location_lat)) *
          cos(radians(p.location_lng) - radians(me.location_lng)) +
          sin(radians(me.location_lat)) * sin(radians(p.location_lat))
        )
      ELSE NULL
    END as distance_km
  FROM profiles p
  CROSS JOIN profiles me
  LEFT JOIN user_sports us1 ON us1.user_id = p_profile_id
  LEFT JOIN user_sports us2 ON us2.user_id = p.id AND us2.activity_id = us1.activity_id
  WHERE me.id = p_profile_id
    AND p.id != p_profile_id
    AND p.is_banned = false
    AND NOT EXISTS (
      SELECT 1 FROM friendships f 
      WHERE (f.requester_id = p_profile_id AND f.addressee_id = p.id)
         OR (f.requester_id = p.id AND f.addressee_id = p_profile_id)
    )
  GROUP BY p.id, p.username, p.profile_image, p.bio, me.location_lat, me.location_lng, p.location_lat, p.location_lng
  ORDER BY shared_activities DESC, distance_km ASC NULLS LAST
  LIMIT p_limit;
$$;
