update public.profiles
set auto_renew = false,
    updated_at = now()
where gateway_subscription_id is null
  and auto_renew is distinct from false;
