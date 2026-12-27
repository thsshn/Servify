revoke all on function public.is_kyc_approved(uuid) from public, anon, authenticated;
grant execute on function public.is_kyc_approved(uuid) to service_role;
