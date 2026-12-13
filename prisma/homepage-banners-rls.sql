-- Supabase Row Level Security & Storage Policies for Homepage Banner Management
-- Existing tables (users, classrooms, exams, submissions) and private buckets
-- (exam-papers, cq-submissions) remain untouched.

ALTER TABLE IF EXISTS public.homepage_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.homepage_banner_logs ENABLE ROW LEVEL SECURITY;

-- Public visitors and signed-in clients via anon/authenticated PostgREST keys
-- may ONLY read published (is_active = true) banners.
DROP POLICY IF EXISTS "Public read active homepage banners" ON public.homepage_banners;
CREATE POLICY "Public read active homepage banners"
  ON public.homepage_banners
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Direct client writes to homepage_banners and audit logs via anon/authenticated keys
-- are denied (only authenticated server API routes using service/Postgres credentials modify them).
DROP POLICY IF EXISTS "No direct anon write on homepage banners" ON public.homepage_banners;
DROP POLICY IF EXISTS "No direct anon read on banner logs" ON public.homepage_banner_logs;

-- Ensure homepage-banners bucket exists with public read access (private exam buckets untouched)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'homepage-banners',
  'homepage-banners',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read homepage banner images" ON storage.objects;
CREATE POLICY "Public read homepage banner images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'homepage-banners');
