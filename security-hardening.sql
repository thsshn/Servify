-- Servify security hardening for the current Supabase schema.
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
