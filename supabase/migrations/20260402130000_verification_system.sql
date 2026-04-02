-- Add ID document URL column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS verification_id_url TEXT;

-- Create private verification storage bucket (not public)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'verification',
  'verification',
  false,
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Users can upload their own verification docs (into their own folder)
CREATE POLICY "Users can upload their own verification docs"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'verification'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Users can update their own verification docs
CREATE POLICY "Users can update their own verification docs"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'verification'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Users can view their own docs; admins and moderators can view all
CREATE POLICY "Verification docs viewable by owner and admins"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'verification'
    AND (
      auth.uid()::text = (storage.foldername(name))[1]
      OR has_role(auth.uid(), 'admin')
      OR has_role(auth.uid(), 'moderator')
    )
  );
