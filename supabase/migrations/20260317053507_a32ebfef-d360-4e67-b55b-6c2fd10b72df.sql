
-- Create map_pins table for deals, events, and store markers
CREATE TABLE public.map_pins (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'event',
  sport_type TEXT,
  location_name TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  start_time TIMESTAMP WITH TIME ZONE,
  end_time TIMESTAMP WITH TIME ZONE,
  external_link TEXT,
  is_approved BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.map_pins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Map pins are viewable by everyone" ON public.map_pins
  FOR SELECT TO public USING (true);

CREATE POLICY "Authenticated users can create pins" ON public.map_pins
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = (SELECT user_id FROM profiles WHERE id = creator_id));

CREATE POLICY "Creators can update their pins" ON public.map_pins
  FOR UPDATE TO authenticated
  USING (auth.uid() = (SELECT user_id FROM profiles WHERE id = creator_id));

CREATE POLICY "Admins can delete pins" ON public.map_pins
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update any pin" ON public.map_pins
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create user_sports junction table
CREATE TABLE public.user_sports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  priority INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, activity_id)
);

ALTER TABLE public.user_sports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "User sports viewable by everyone" ON public.user_sports
  FOR SELECT TO public USING (true);

CREATE POLICY "Users can manage own sports" ON public.user_sports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = (SELECT user_id FROM profiles WHERE id = user_sports.user_id));

CREATE POLICY "Users can delete own sports" ON public.user_sports
  FOR DELETE TO authenticated
  USING (auth.uid() = (SELECT user_id FROM profiles WHERE id = user_sports.user_id));
