-- Lead Engine run log: records every discovery execution and its outcome.
create table if not exists public.lead_engine_runs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  city text,
  status text not null default 'running' check (status in ('running','completed','failed')),
  found_count integer not null default 0,
  inserted_count integer not null default 0,
  updated_count integer not null default 0,
  skipped_count integer not null default 0,
  error_summary text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists lead_engine_runs_created_idx on public.lead_engine_runs(created_at desc);
alter table public.lead_engine_runs enable row level security;
drop policy if exists "Admins manage lead engine runs" on public.lead_engine_runs;
create policy "Admins manage lead engine runs" on public.lead_engine_runs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.lead_engine_runs to authenticated;
