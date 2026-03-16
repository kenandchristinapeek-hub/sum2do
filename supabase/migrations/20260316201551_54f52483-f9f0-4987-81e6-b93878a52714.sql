-- Enable PostGIS for location support
CREATE EXTENSION IF NOT EXISTS postgis;

-- Create enum for verified status
CREATE TYPE public.verified_status AS ENUM ('pending', 'verified', 'rejected');

-- Create enum for report status
CREATE TYPE public.report_status AS ENUM ('open', 'reviewed', 'resolved', 'dismissed');

-- 1. Profiles table
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  bio TEXT,
  profile_image TEXT,
  verification_selfie TEXT,
  verified_status verified_status DEFAULT 'pending',
  location_lat DOUBLE PRECISION,
  location_lng DOUBLE PRECISION,
  red_flags INT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 2. Activities table
CREATE TABLE public.activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  icon_slug TEXT
);

-- 3. Meetups table
CREATE TABLE public.meetups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  activity_id UUID NOT NULL REFERENCES public.activities(id),
  creator_id UUID NOT NULL REFERENCES public.profiles(id),
  title TEXT NOT NULL,
  description TEXT,
  location_name TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  max_participants INT NOT NULL CHECK (max_participants >= 2),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 4. Meetup Participants table
CREATE TABLE public.meetup_participants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  meetup_id UUID NOT NULL REFERENCES public.meetups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(meetup_id, user_id)
);

-- 5. Messages table
CREATE TABLE public.messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  meetup_id UUID NOT NULL REFERENCES public.meetups(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  message_text TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 6. Reports table
CREATE TABLE public.reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reporter_id UUID NOT NULL REFERENCES public.profiles(id),
  reported_user_id UUID NOT NULL REFERENCES public.profiles(id),
  reason TEXT NOT NULL,
  description TEXT,
  status report_status DEFAULT 'open',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 7. Ratings table
CREATE TABLE public.ratings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id),
  reviewed_user_id UUID NOT NULL REFERENCES public.profiles(id),
  meetup_id UUID NOT NULL REFERENCES public.meetups(id),
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetup_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can create their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- RLS Policies for activities (public read)
CREATE POLICY "Activities are viewable by everyone" ON public.activities FOR SELECT USING (true);

-- RLS Policies for meetups
CREATE POLICY "Meetups are viewable by everyone" ON public.meetups FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create meetups" ON public.meetups FOR INSERT WITH CHECK (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = creator_id));
CREATE POLICY "Creators can update their meetups" ON public.meetups FOR UPDATE USING (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = creator_id));

-- RLS Policies for meetup_participants
CREATE POLICY "Participants are viewable by everyone" ON public.meetup_participants FOR SELECT USING (true);
CREATE POLICY "Users can join meetups" ON public.meetup_participants FOR INSERT WITH CHECK (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = meetup_participants.user_id));
CREATE POLICY "Users can leave meetups" ON public.meetup_participants FOR DELETE USING (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = user_id));

-- RLS Policies for messages
CREATE POLICY "Meetup members can view messages" ON public.messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.meetup_participants WHERE meetup_id = messages.meetup_id AND user_id = (SELECT id FROM public.profiles WHERE user_id = auth.uid()))
  OR auth.uid() = (SELECT user_id FROM public.profiles WHERE id = (SELECT creator_id FROM public.meetups WHERE id = messages.meetup_id))
);
CREATE POLICY "Meetup members can send messages" ON public.messages FOR INSERT WITH CHECK (
  auth.uid() = (SELECT user_id FROM public.profiles WHERE id = sender_id)
  AND (
    EXISTS (SELECT 1 FROM public.meetup_participants WHERE meetup_id = messages.meetup_id AND user_id = sender_id)
    OR sender_id = (SELECT creator_id FROM public.meetups WHERE id = messages.meetup_id)
  )
);

-- RLS Policies for reports
CREATE POLICY "Users can create reports" ON public.reports FOR INSERT WITH CHECK (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = reporter_id));
CREATE POLICY "Users can view their own reports" ON public.reports FOR SELECT USING (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = reporter_id));

-- RLS Policies for ratings
CREATE POLICY "Ratings are viewable by everyone" ON public.ratings FOR SELECT USING (true);
CREATE POLICY "Users can create ratings" ON public.ratings FOR INSERT WITH CHECK (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = reviewer_id));

-- Seed activities
INSERT INTO public.activities (name, slug, icon_slug) VALUES
  ('Lifting', 'lifting', 'dumbbell'),
  ('Basketball', 'basketball', 'circle-dot'),
  ('Golf', 'golf', 'flag'),
  ('Running', 'running', 'person-standing'),
  ('Pickleball', 'pickleball', 'zap');

-- Enable Realtime for messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- Create storage bucket for profile images
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true);

CREATE POLICY "Avatar images are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Users can upload their own avatar" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can update their own avatar" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Trigger to auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, username)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || LEFT(NEW.id::text, 8)));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();