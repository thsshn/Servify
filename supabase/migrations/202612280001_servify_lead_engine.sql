-- Servify Lead Engine schema (also installed on the connected Supabase project).
create table if not exists public.lead_prospects (
 id uuid primary key default gen_random_uuid(), business_name text not null, normalized_name text not null,
 city text, state text, category text, platform text, profile_url text, website_url text,
 public_email text, public_phone text, source_query text, source_title text, source_snippet text, evidence_url text,
 discovered_at timestamptz not null default now(), last_seen_at timestamptz not null default now(),
 status text not null default 'new' check (status in ('new','qualified','contacted','replied','interested','not_interested','do_not_contact','converted','archived')),
 outreach_channel text, outreach_message text, outreach_sent_at timestamptz, last_reply_at timestamptz, opted_out_at timestamptz,
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint lead_prospects_normalized_name_city_platform_key unique (normalized_name, city, platform)
);
create index if not exists lead_prospects_status_idx on public.lead_prospects(status, discovered_at desc);
create index if not exists lead_prospects_city_category_idx on public.lead_prospects(city, category);
create index if not exists lead_prospects_email_idx on public.lead_prospects(lower(public_email)) where public_email is not null;
create table if not exists public.lead_outreach_events (
 id uuid primary key default gen_random_uuid(), prospect_id uuid not null references public.lead_prospects(id) on delete cascade,
 channel text not null, event_type text not null check (event_type in ('prepared','sent','delivered','bounced','replied','follow_up_sent','opted_out','failed','status_changed','discovered')),
 message text, provider_message_id text, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index if not exists lead_outreach_events_prospect_idx on public.lead_outreach_events(prospect_id, created_at desc);
create table if not exists public.lead_engine_runs (
 id uuid primary key default gen_random_uuid(), action text not null, city text,
 status text not null default 'running' check (status in ('running','completed','failed')),
 found_count integer not null default 0, inserted_count integer not null default 0, updated_count integer not null default 0,
 skipped_count integer not null default 0, error_summary text, started_at timestamptz not null default now(),
 completed_at timestamptz, actor_id uuid references auth.users(id) on delete set null, created_at timestamptz not null default now()
);
create index if not exists lead_engine_runs_created_idx on public.lead_engine_runs(created_at desc);
alter table public.lead_prospects enable row level security;
alter table public.lead_outreach_events enable row level security;
alter table public.lead_engine_runs enable row level security;
drop policy if exists "Admins manage lead prospects" on public.lead_prospects;
create policy "Admins manage lead prospects" on public.lead_prospects for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage lead outreach events" on public.lead_outreach_events;
create policy "Admins manage lead outreach events" on public.lead_outreach_events for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage lead engine runs" on public.lead_engine_runs;
create policy "Admins manage lead engine runs" on public.lead_engine_runs for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.lead_prospects, public.lead_outreach_events, public.lead_engine_runs to authenticated;
create or replace function public.set_lead_prospect_updated_at() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists lead_prospects_updated_at on public.lead_prospects;
create trigger lead_prospects_updated_at before update on public.lead_prospects for each row execute function public.set_lead_prospect_updated_at();
create or replace function public.enforce_lead_opt_out() returns trigger language plpgsql set search_path = '' as $$
begin
 if old.opted_out_at is not null then new.opted_out_at := old.opted_out_at; new.status := 'do_not_contact';
 elsif new.status = 'do_not_contact' and new.opted_out_at is null then new.opted_out_at := now(); end if;
 return new;
end; $$;
drop trigger if exists lead_prospects_opt_out_guard on public.lead_prospects;
create trigger lead_prospects_opt_out_guard before update on public.lead_prospects for each row execute function public.enforce_lead_opt_out();
