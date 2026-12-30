-- Public Record: moderated, redacted public story feed.
-- Run AFTER supabase/schema.sql in the Supabase SQL Editor.
--
-- Privacy model:
--   * Raw submissions (experiences) stay private: no public SELECT, ever.
--   * A story is eligible for publication only if the submitter opted in
--     (publish_consent = true).
--   * Moderators (authenticated users listed in public.moderators) review a
--     queue, edit a REDACTED copy, and approve it into public_stories.
--   * The public site reads only public_stories: redacted text, topics,
--     service area, and month/year. No ids that link back to experiences,
--     no exact timestamps.
--   * Submitters receive a random removal code at submission time; anyone
--     presenting the code can delete the raw submission and its public copy.

-- ---------------------------------------------------------------------------
-- 1. Extend experiences with consent + moderation state
-- ---------------------------------------------------------------------------
alter table public.experiences
  add column if not exists publish_consent boolean not null default false,
  add column if not exists moderation_status text not null default 'pending'
    check (moderation_status in ('pending','approved','rejected','held')),
  add column if not exists removal_code_hash text,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderator_note text;

-- Anonymous submitters may set consent + removal code hash on insert.
revoke insert on public.experiences from anon, authenticated;
grant insert (topics, service_area, narrative, desired_change,
              publish_consent, removal_code_hash)
  on public.experiences to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Moderators allowlist (add rows manually in the SQL editor / dashboard)
-- ---------------------------------------------------------------------------
create table if not exists public.moderators (
  user_id uuid primary key,
  note text,
  added_at timestamptz not null default now()
);
alter table public.moderators enable row level security;
revoke all on public.moderators from anon, authenticated;

create or replace function public.is_moderator()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.moderators m where m.user_id = auth.uid()
  );
$$;
revoke all on function public.is_moderator() from public;
grant execute on function public.is_moderator() to authenticated;

-- Moderators can read the queue and update moderation fields.
grant select, update (moderation_status, moderated_at, moderator_note)
  on public.experiences to authenticated;

drop policy if exists "Moderators read queue" on public.experiences;
create policy "Moderators read queue"
  on public.experiences for select to authenticated
  using (public.is_moderator());

drop policy if exists "Moderators update status" on public.experiences;
create policy "Moderators update status"
  on public.experiences for update to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

-- ---------------------------------------------------------------------------
-- 3. Public stories: redacted copies only
-- ---------------------------------------------------------------------------
create table if not exists public.public_stories (
  id uuid primary key default gen_random_uuid(),
  -- Internal link for takedown; never exposed to anon (column-level grants).
  experience_id uuid references public.experiences(id) on delete cascade,
  topics text[] not null,
  service_area text,
  public_narrative text not null
    check (char_length(btrim(public_narrative)) between 20 and 3000),
  public_desired_change text
    check (public_desired_change is null or char_length(public_desired_change) <= 1500),
  -- Month precision only, so publication timing cannot identify a submitter.
  published_month date not null default date_trunc('month', now())::date,
  created_at timestamptz not null default now()
);

alter table public.public_stories enable row level security;
revoke all on public.public_stories from anon, authenticated;

-- Public read of redacted fields only (no experience_id, no created_at).
grant select (id, topics, service_area, public_narrative,
              public_desired_change, published_month)
  on public.public_stories to anon, authenticated;

drop policy if exists "Public reads redacted stories" on public.public_stories;
create policy "Public reads redacted stories"
  on public.public_stories for select to anon, authenticated
  using (true);

-- Moderators manage public copies.
grant insert, update, delete on public.public_stories to authenticated;
grant select (experience_id, created_at) on public.public_stories to authenticated;

drop policy if exists "Moderators manage public stories" on public.public_stories;
create policy "Moderators manage public stories"
  on public.public_stories for all to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

-- ---------------------------------------------------------------------------
-- 4. Removal by code: submitter can delete their story anonymously.
--    The client sends sha256(code) hex; we compare hashes, never store codes.
-- ---------------------------------------------------------------------------
create or replace function public.remove_my_story(code_hash text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  removed int;
begin
  if code_hash is null or char_length(code_hash) <> 64 then
    return false;
  end if;
  delete from public.experiences
   where removal_code_hash = code_hash;
  get diagnostics removed = row_count;
  -- public_stories rows cascade via experience_id.
  return removed > 0;
end;
$$;
revoke all on function public.remove_my_story(text) from public;
grant execute on function public.remove_my_story(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Approve helper: copy a redacted version into public_stories and mark
--    the raw submission approved, in one call from the moderation page.
-- ---------------------------------------------------------------------------
create or replace function public.approve_story(
  exp_id uuid,
  redacted_narrative text,
  redacted_change text default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  exp public.experiences%rowtype;
  new_id uuid;
begin
  if not public.is_moderator() then
    raise exception 'not a moderator';
  end if;
  select * into exp from public.experiences where id = exp_id;
  if not found then
    raise exception 'submission not found';
  end if;
  if not exp.publish_consent then
    raise exception 'submitter did not consent to publication';
  end if;
  insert into public.public_stories
    (experience_id, topics, service_area, public_narrative, public_desired_change)
  values
    (exp.id, exp.topics, exp.service_area, redacted_narrative, redacted_change)
  returning id into new_id;
  update public.experiences
     set moderation_status = 'approved', moderated_at = now()
   where id = exp_id;
  return new_id;
end;
$$;
revoke all on function public.approve_story(uuid, text, text) from public;
grant execute on function public.approve_story(uuid, text, text) to authenticated;
