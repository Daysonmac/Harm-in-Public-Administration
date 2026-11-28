-- Public Record: private experience submissions + aggregate-only public counts.
-- Run in the Supabase SQL Editor. Never grant public SELECT access to experiences.

create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  topics text[] not null check (
    cardinality(topics) between 1 and 6 and
    topics <@ array['access','treatment','process','financial','safety','other']::text[]
  ),
  service_area text check (
    service_area is null or service_area in (
      'Benefits or social support', 'Healthcare or public health', 'Education',
      'Housing', 'Immigration or border services', 'Police, courts, or corrections',
      'Local government', 'Other public service', 'Prefer not to say'
    )
  ),
  narrative text not null check (char_length(btrim(narrative)) between 20 and 3000),
  desired_change text check (desired_change is null or char_length(desired_change) <= 1500),
  created_at timestamptz not null default now()
);

alter table public.experiences enable row level security;
revoke all on public.experiences from anon, authenticated;
grant insert (topics, service_area, narrative, desired_change) on public.experiences to anon;
grant insert (topics, service_area, narrative, desired_change) on public.experiences to authenticated;

drop policy if exists "Anyone can submit an experience" on public.experiences;
create policy "Anyone can submit an experience"
  on public.experiences for insert to anon, authenticated
  with check (true);

-- Expose only counts, never submitted text. SECURITY DEFINER is necessary because
-- the source table intentionally has no public SELECT policy. The function has no
-- caller-controlled filters and returns only a fixed set of broad topic totals.
create or replace function public.get_public_theme_counts()
returns table(theme text, total bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select topic_list.theme, count(e.id)::bigint as total
  from unnest(array['access','treatment','process','financial','safety','other']::text[]) as topic_list(theme)
  left join public.experiences as e on topic_list.theme = any(e.topics)
  group by topic_list.theme
  order by topic_list.theme;
$$;

revoke all on function public.get_public_theme_counts() from public;
grant execute on function public.get_public_theme_counts() to anon, authenticated;
