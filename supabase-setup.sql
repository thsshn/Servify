-- ═══════════════════════════════════════════════════════
--  SERVIFY — SUPABASE SETUP SQL
--  Run this entire file in: Supabase Dashboard → SQL Editor
--  Order matters — run top to bottom.
-- ═══════════════════════════════════════════════════════


-- ─────────────────────────────────────────────────────
-- 1. TABLES
-- ─────────────────────────────────────────────────────

-- profiles: one row per auth.users user, created on signup
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   TEXT,
  phone       TEXT,
  location    TEXT,
  role        TEXT NOT NULL DEFAULT 'seeker',   -- 'seeker' | 'provider' | 'admin'
  banned      BOOLEAN NOT NULL DEFAULT FALSE,
  notif_prefs JSONB DEFAULT '{"email_notif": true, "enquiry_notif": true}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ
);

-- providers: extended profile for provider accounts
CREATE TABLE IF NOT EXISTS public.providers (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT,
  category      TEXT,
  description   TEXT,
  tagline       TEXT,
  about         TEXT,
  years         INT,
  ssm           TEXT,
  phone         TEXT,
  email         TEXT,
  website       TEXT,
  facebook      TEXT,
  instagram     TEXT,
  addr1         TEXT,
  addr2         TEXT,
  city          TEXT,
  postcode      TEXT,
  state         TEXT,
  service_area  TEXT,
  hours         JSONB,
  gallery       JSONB,
  services_json TEXT,
  cover_url     TEXT,
  avatar_url    TEXT,
  status        TEXT NOT NULL DEFAULT 'pending',  -- 'pending' | 'active' | 'suspended'
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ
);

-- listings: individual service listings posted by providers
CREATE TABLE IF NOT EXISTS public.listings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,
  description   TEXT,
  price         NUMERIC(10,2) NOT NULL DEFAULT 0,
  location      TEXT,
  phone         TEXT,
  provider_name TEXT,
  status        TEXT NOT NULL DEFAULT 'pending',  -- 'pending' | 'active' | 'rejected'
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- contacts: messages from the contact form and help requests
CREATE TABLE IF NOT EXISTS public.contacts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT,
  email      TEXT,
  subject    TEXT,
  message    TEXT NOT NULL,
  user_id    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- reviews: customer reviews on listings
CREATE TABLE IF NOT EXISTS public.reviews (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id     UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  reviewer_id    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_name  TEXT NOT NULL DEFAULT 'Anonymous',
  rating         INT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment        TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add updated_at index for listings (used in activity log queries)
CREATE INDEX IF NOT EXISTS idx_listings_updated_at ON public.listings(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_status     ON public.listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_user_id    ON public.listings(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_created_at ON public.contacts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_listing_id  ON public.reviews(listing_id);


-- ─────────────────────────────────────────────────────
-- SECURITY DEFINER avoids recursive profiles RLS checks in admin policies.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- 2. TRIGGER: auto-create profiles row on signup
--    Ensures profiles table is always populated even if
--    the client-side upsert fails (e.g. email not confirmed yet)
-- ─────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role, created_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    CASE WHEN NEW.raw_user_meta_data->>'role' = 'provider' THEN 'provider' ELSE 'seeker' END,
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ─────────────────────────────────────────────────────
-- 3. STORAGE BUCKET: provider-media
--    Create this bucket in Storage → New Bucket if it
--    doesn't exist, then run the policies below.
-- ─────────────────────────────────────────────────────

-- Allow authenticated users to upload to their own folder
-- (Run in Storage → Policies if not using SQL editor)
INSERT INTO storage.buckets (id, name, public)
VALUES ('provider-media', 'provider-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Listing and avatar images are public; writes are limited to the user's own folder.
DROP POLICY IF EXISTS "Authenticated users can upload provider media" ON storage.objects;
CREATE POLICY "Authenticated users can upload provider media"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'provider-media'
  AND (storage.foldername(name))[1] IN ('listings', 'avatars')
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "Provider media is publicly readable" ON storage.objects;
CREATE POLICY "Provider media is publicly readable"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'provider-media');

DROP POLICY IF EXISTS "Users can update their own media" ON storage.objects;
CREATE POLICY "Users can update their own media"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'provider-media'
  AND (storage.foldername(name))[1] IN ('listings', 'avatars')
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
)
WITH CHECK (
  bucket_id = 'provider-media'
  AND (storage.foldername(name))[1] IN ('listings', 'avatars')
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "Users can delete their own media" ON storage.objects;
CREATE POLICY "Users can delete their own media"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'provider-media'
  AND (storage.foldername(name))[1] IN ('listings', 'avatars')
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);

-- Identity documents stay private. The app stores them under <user-id>/<file-name>.
INSERT INTO storage.buckets (id, name, public)
VALUES ('kyc-docs', 'kyc-docs', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Users can upload own KYC files" ON storage.objects;
CREATE POLICY "Users can upload own KYC files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'kyc-docs'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "Users and admins can view KYC files" ON storage.objects;
CREATE POLICY "Users and admins can view KYC files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'kyc-docs'
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR (SELECT public.is_admin())
  )
);

DROP POLICY IF EXISTS "Users can delete own KYC files" ON storage.objects;
CREATE POLICY "Users can delete own KYC files"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'kyc-docs'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);


-- ─────────────────────────────────────────────────────
-- 4. ROW LEVEL SECURITY (RLS)
-- ─────────────────────────────────────────────────────

-- Enable RLS on all tables
ALTER TABLE public.profiles  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews   ENABLE ROW LEVEL SECURITY;




-- ── profiles ──
-- Users can read and write their own profile
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

-- Admin access is checked by a SECURITY DEFINER helper to avoid policy recursion.
CREATE POLICY "Admin can view all profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY "Admin can update all profiles"
  ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));


-- ── providers ──
-- Providers can read and write their own extended profile
CREATE POLICY "Providers can view own provider record"
  ON public.providers FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Providers can insert own provider record"
  ON public.providers FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Providers can update own provider record"
  ON public.providers FOR UPDATE TO authenticated
  USING (auth.uid() = id);

-- Remove any prior broad anon table policy; public pages use a limited RPC.
DROP POLICY IF EXISTS "Anyone can view provider profiles" ON public.providers;
-- get_public_provider_profile() should expose only fields needed on a public profile.


-- ── listings ──
-- Anyone (including unauthenticated) can view active listings
CREATE POLICY "Anyone can view active listings"
  ON public.listings FOR SELECT TO anon
  USING (status = 'active');

-- Authenticated users can view active listings (and their own)
CREATE POLICY "Authenticated users can view active listings"
  ON public.listings FOR SELECT TO authenticated
  USING (status = 'active' OR user_id = auth.uid());

-- Providers can insert their own listings
CREATE POLICY "Providers can insert listings"
  ON public.listings FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Providers can update their own listings
CREATE POLICY "Providers can update own listings"
  ON public.listings FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

-- Providers can delete their own listings
CREATE POLICY "Providers can delete own listings"
  ON public.listings FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Admin can view, update, delete all listings
CREATE POLICY "Admin can view all listings"
  ON public.listings FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

CREATE POLICY "Admin can update all listings"
  ON public.listings FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

CREATE POLICY "Admin can delete all listings"
  ON public.listings FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );


-- ── contacts ──
-- Anyone can submit a contact message
CREATE POLICY "Anyone can insert contact messages"
  ON public.contacts FOR INSERT TO anon
  WITH CHECK (true);

CREATE POLICY "Authenticated users can insert contact messages"
  ON public.contacts FOR INSERT TO authenticated
  WITH CHECK (true);

-- Providers can view messages addressed to their listings
-- (Full inbox feature — simplified: providers read messages where user_id matches a listing they own)
CREATE POLICY "Providers can view enquiries about their listings"
  ON public.contacts FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );


-- ── reviews ──
-- Anyone can read reviews
CREATE POLICY "Anyone can read reviews"
  ON public.reviews FOR SELECT TO anon
  USING (true);

CREATE POLICY "Authenticated users can read reviews"
  ON public.reviews FOR SELECT TO authenticated
  USING (true);

-- Authenticated users can post reviews
CREATE POLICY "Authenticated users can post reviews"
  ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = reviewer_id);

-- Admin can delete reviews
CREATE POLICY "Admin can delete reviews"
  ON public.reviews FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );


-- ─────────────────────────────────────────────────────
-- Security triggers also applied to fresh installations below.
-- Review against the live schema and existing RLS policies before applying.
-- This migration protects role and moderation fields; it does not replace a
-- complete RLS/storage-policy audit.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  safe_role text;
BEGIN
  safe_role := CASE
    WHEN NEW.raw_user_meta_data ->> 'role' = 'provider' THEN 'provider'
    ELSE 'seeker'
  END;

  INSERT INTO public.profiles (id, full_name, role, created_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    safe_role,
    pg_catalog.now()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_profile_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF NEW.id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'A user may only create their own profile';
    END IF;
    NEW.role := CASE WHEN NEW.role = 'provider' THEN 'provider' ELSE 'seeker' END;
    NEW.banned := false;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_insert ON public.profiles;
CREATE TRIGGER guard_profile_insert
BEFORE INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_insert();

CREATE OR REPLACE FUNCTION public.guard_profile_self_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  old_data jsonb := pg_catalog.to_jsonb(OLD);
  new_data jsonb := pg_catalog.to_jsonb(NEW);
  field_name text;
BEGIN
  IF auth.uid() = OLD.id THEN
    IF NEW.role NOT IN ('seeker', 'provider') THEN
      RAISE EXCEPTION 'Only an administrator can assign a privileged role';
    END IF;

    IF OLD.role IN ('admin', 'moderator') AND NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Administrators cannot change their own role';
    END IF;

    FOR field_name IN SELECT pg_catalog.jsonb_object_keys(old_data)
    LOOP
      IF field_name NOT IN ('full_name', 'phone', 'location', 'language',
                            'saved_listings', 'notif_prefs', 'updated_at', 'role')
         AND old_data -> field_name IS DISTINCT FROM new_data -> field_name THEN
        RAISE EXCEPTION 'Only account profile fields may be changed by the account owner';
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_self_updates ON public.profiles;
CREATE TRIGGER protect_profile_self_updates
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_self_updates();

CREATE OR REPLACE FUNCTION public.guard_provider_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() = NEW.id THEN
    NEW.status := 'pending';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_provider_insert ON public.providers;
CREATE TRIGGER guard_provider_insert
BEFORE INSERT ON public.providers
FOR EACH ROW EXECUTE FUNCTION public.guard_provider_insert();

CREATE OR REPLACE FUNCTION public.guard_provider_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() = OLD.id AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Only an administrator can change provider status';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_provider_status ON public.providers;
CREATE TRIGGER protect_provider_status
BEFORE UPDATE ON public.providers
FOR EACH ROW EXECUTE FUNCTION public.guard_provider_status();

CREATE OR REPLACE FUNCTION public.guard_listing_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  old_data jsonb := pg_catalog.to_jsonb(OLD);
  new_data jsonb := pg_catalog.to_jsonb(NEW);
  field_name text;
BEGIN
  IF auth.uid() = OLD.user_id THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       AND NOT (
         (NEW.status = 'pending' AND OLD.status IN ('active', 'rejected'))
         OR (NEW.status = 'paused' AND OLD.status = 'active')
         OR (NEW.status = 'active' AND OLD.status = 'paused')
       ) THEN
      RAISE EXCEPTION 'Providers may resubmit, pause, or resume their own listings but cannot approve them';
    END IF;

    FOREACH field_name IN ARRAY ARRAY[
      'verified', 'verified_business', 'founding', 'suspension_reason'
    ]
    LOOP
      IF old_data -> field_name IS DISTINCT FROM new_data -> field_name THEN
        RAISE EXCEPTION 'Only an administrator can change listing moderation fields';
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_listing_moderation ON public.listings;
CREATE TRIGGER protect_listing_moderation
BEFORE UPDATE ON public.listings
FOR EACH ROW EXECUTE FUNCTION public.guard_listing_moderation();

CREATE OR REPLACE FUNCTION public.guard_listing_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() = NEW.user_id THEN
    NEW := pg_catalog.jsonb_populate_record(
      NEW,
      pg_catalog.jsonb_build_object(
        'status', 'pending',
        'verified', false,
        'verified_business', false,
        'founding', false,
        'suspension_reason', NULL
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_listing_insert ON public.listings;
CREATE TRIGGER guard_listing_insert
BEFORE INSERT ON public.listings
FOR EACH ROW EXECUTE FUNCTION public.guard_listing_insert();

-- This blocks self-promotion and provider self-approval at the database layer.
-- It does not fix every issue found in the starter SQL: review eligibility,
-- public-column exposure, KYC bucket policies, MFA enforcement, and existing
-- permissive policies must still be checked against the live Supabase project.


-- 5. MAKE YOUR ACCOUNT AN ADMIN
--    Replace the email below with your actual admin email,
--    then run this AFTER you have signed up.
-- ─────────────────────────────────────────────────────

-- UPDATE public.profiles
-- SET role = 'admin'
-- WHERE id = (SELECT id FROM auth.users WHERE email = 'YOUR_ADMIN_EMAIL@example.com');


-- ─────────────────────────────────────────────────────
-- 6. VERIFY SETUP
-- ─────────────────────────────────────────────────────
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
