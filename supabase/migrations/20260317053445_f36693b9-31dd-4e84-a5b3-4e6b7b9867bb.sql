
INSERT INTO public.activities (name, slug, icon_slug) VALUES
  ('Bodybuilding', 'bodybuilding', 'dumbbell'),
  ('Powerlifting', 'powerlifting', 'dumbbell'),
  ('CrossFit', 'crossfit', 'zap'),
  ('Football', 'football', 'football'),
  ('Baseball', 'baseball', 'target'),
  ('Soccer', 'soccer', 'circle'),
  ('Tennis', 'tennis', 'circle-dot'),
  ('Cycling', 'cycling', 'bike'),
  ('Swimming', 'swimming', 'waves'),
  ('MMA', 'mma', 'swords'),
  ('Boxing', 'boxing', 'hand-fist'),
  ('Wrestling', 'wrestling', 'users'),
  ('Jiu-Jitsu', 'jiu-jitsu', 'shield'),
  ('Volleyball', 'volleyball', 'circle-dot'),
  ('Track & Field', 'track-field', 'timer'),
  ('Skateboarding', 'skateboarding', 'arrow-right'),
  ('Surfing', 'surfing', 'waves'),
  ('Snowboarding', 'snowboarding', 'mountain'),
  ('Skiing', 'skiing', 'mountain'),
  ('Yoga', 'yoga', 'flower'),
  ('Hiking', 'hiking', 'mountain'),
  ('Rock Climbing', 'rock-climbing', 'mountain'),
  ('Rowing', 'rowing', 'ship'),
  ('Martial Arts', 'martial-arts', 'swords'),
  ('Esports', 'esports', 'gamepad'),
  ('Other', 'other', 'trophy')
ON CONFLICT (slug) DO UPDATE SET icon_slug = EXCLUDED.icon_slug;

UPDATE public.activities SET icon_slug = 'dumbbell' WHERE slug = 'lifting';
UPDATE public.activities SET icon_slug = 'circle-dot' WHERE slug = 'basketball';
UPDATE public.activities SET icon_slug = 'flag' WHERE slug = 'golf';
UPDATE public.activities SET icon_slug = 'person-standing' WHERE slug = 'running';
UPDATE public.activities SET icon_slug = 'zap' WHERE slug = 'pickleball';
