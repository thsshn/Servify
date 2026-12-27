CREATE OR REPLACE FUNCTION public.get_public_provider_profile(p_id uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select json_build_object(
    'id', p.id, 'business_name', p.business_name, 'category', p.category, 'location', p.location,
    'tagline', p.tagline, 'about', p.about, 'years', p.years, 'ssm', case when auth.uid() = p.id then p.ssm else null end,
    'website', p.website, 'facebook', p.facebook, 'instagram', p.instagram,
    'city', p.city, 'state', p.state, 'service_area', p.service_area,
    'hours', p.hours, 'gallery', p.gallery, 'services_json', p.services_json,
    'cover_url', p.cover_url, 'avatar_url', p.avatar_url,
    'ic_verified', exists (select 1 from public.provider_verifications v where v.user_id = p.id and v.status = 'approved'))
  from public.providers p
  where p.id = p_id
    and exists (select 1 from public.listings l where l.user_id = p.id and l.status = 'active')
  limit 1;
$function$
