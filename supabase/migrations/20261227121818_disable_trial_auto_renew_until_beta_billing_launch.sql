alter table public.profiles
  alter column auto_renew set default false;

update public.profiles
set auto_renew = false,
    updated_at = now()
where role = 'provider'
  and subscription_status in ('trial', 'pending_payment')
  and gateway_subscription_id is null
  and auto_renew is distinct from false;