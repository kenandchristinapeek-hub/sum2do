-- Activity heat points table
CREATE TABLE public.activity_heat (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  intensity DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  heat_type TEXT NOT NULL DEFAULT 'activity',
  source_id UUID,
  creator_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '24 hours')
);

-- Index for efficient spatial + time queries
CREATE INDEX idx_activity_heat_expires ON public.activity_heat (expires_at);
CREATE INDEX idx_activity_heat_location ON public.activity_heat (latitude, longitude);

-- Enable RLS
ALTER TABLE public.activity_heat ENABLE ROW LEVEL SECURITY;

-- Everyone can read heat points (it's anonymous aggregate data)
CREATE POLICY "Heat points are viewable by everyone"
  ON public.activity_heat FOR SELECT
  TO public
  USING (true);

-- Authenticated users can insert (via triggers or manual check-in)
CREATE POLICY "Authenticated users can create heat points"
  ON public.activity_heat FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_heat;

-- ======================
-- TRIGGER: New meetup → heat point
-- ======================
CREATE OR REPLACE FUNCTION public.generate_heat_on_meetup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.activity_heat (latitude, longitude, intensity, heat_type, source_id, creator_id)
  VALUES (NEW.latitude, NEW.longitude, 0.8, 'meetup', NEW.id, NEW.creator_id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_meetup_heat
  AFTER INSERT ON public.meetups
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_heat_on_meetup();

-- ======================
-- TRIGGER: New message → heat at meetup location
-- ======================
CREATE OR REPLACE FUNCTION public.generate_heat_on_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m_lat DOUBLE PRECISION;
  m_lng DOUBLE PRECISION;
BEGIN
  SELECT latitude, longitude INTO m_lat, m_lng
  FROM public.meetups WHERE id = NEW.meetup_id;
  
  IF m_lat IS NOT NULL THEN
    INSERT INTO public.activity_heat (latitude, longitude, intensity, heat_type, source_id, creator_id)
    VALUES (m_lat, m_lng, 0.3, 'message', NEW.meetup_id, NEW.sender_id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_message_heat
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_heat_on_message();

-- ======================
-- TRIGGER: New map pin → heat point
-- ======================
CREATE OR REPLACE FUNCTION public.generate_heat_on_pin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.activity_heat (latitude, longitude, intensity, heat_type, source_id, creator_id)
  VALUES (NEW.latitude, NEW.longitude, 0.6, 'pin', NEW.id, NEW.creator_id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pin_heat
  AFTER INSERT ON public.map_pins
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_heat_on_pin();

-- ======================
-- TRIGGER: New friendship → heat at both users' locations
-- ======================
CREATE OR REPLACE FUNCTION public.generate_heat_on_friendship()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r_lat DOUBLE PRECISION;
  r_lng DOUBLE PRECISION;
  a_lat DOUBLE PRECISION;
  a_lng DOUBLE PRECISION;
BEGIN
  SELECT location_lat, location_lng INTO r_lat, r_lng
  FROM public.profiles WHERE id = NEW.requester_id;
  
  SELECT location_lat, location_lng INTO a_lat, a_lng
  FROM public.profiles WHERE id = NEW.addressee_id;
  
  IF r_lat IS NOT NULL THEN
    INSERT INTO public.activity_heat (latitude, longitude, intensity, heat_type, source_id, creator_id)
    VALUES (r_lat, r_lng, 0.4, 'friendship', NEW.id, NEW.requester_id);
  END IF;
  
  IF a_lat IS NOT NULL THEN
    INSERT INTO public.activity_heat (latitude, longitude, intensity, heat_type, source_id, creator_id)
    VALUES (a_lat, a_lng, 0.4, 'friendship', NEW.id, NEW.addressee_id);
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_friendship_heat
  AFTER INSERT ON public.friendships
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_heat_on_friendship();

-- ======================
-- TRIGGER: Meetup join → heat point
-- ======================
CREATE OR REPLACE FUNCTION public.generate_heat_on_join()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m_lat DOUBLE PRECISION;
  m_lng DOUBLE PRECISION;
BEGIN
  SELECT latitude, longitude INTO m_lat, m_lng
  FROM public.meetups WHERE id = NEW.meetup_id;
  
  IF m_lat IS NOT NULL THEN
    INSERT INTO public.activity_heat (latitude, longitude, intensity, heat_type, source_id, creator_id)
    VALUES (m_lat, m_lng, 0.5, 'join', NEW.meetup_id, NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_join_heat
  AFTER INSERT ON public.meetup_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_heat_on_join();

-- ======================
-- Cleanup function for expired heat points (call periodically)
-- ======================
CREATE OR REPLACE FUNCTION public.cleanup_expired_heat()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.activity_heat WHERE expires_at < now();
END;
$$;