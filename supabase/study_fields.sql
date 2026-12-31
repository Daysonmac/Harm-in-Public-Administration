-- Optional structured fields modeled on the Do No Harm interview questions
-- (revised Dec 1, 2026). Run before publishing the updated form; until then
-- the form's extra fields would be rejected, so publish order matters.
alter table public.experiences
  add column if not exists gov_level text check (gov_level in
    ('city_town','county','school_district','state','federal','multiple','not_sure')),
  add column if not exists source_type text check (source_type in
    ('person','office','law_policy','combination','not_sure')),
  add column if not exists interaction_channel text check (interaction_channel in
    ('in_person','phone','online','mail','no_contact','multiple')),
  add column if not exists occurred_when text check (occurred_when in
    ('ongoing','past_year','1_3_years','3_10_years','over_10_years')),
  add column if not exists impact_areas text[] check (impact_areas is null or
    impact_areas <@ array['money','time','health','work_school','family','housing','freedom','safety','self']::text[]),
  add column if not exists severity smallint check (severity between 0 and 10),
  add column if not exists still_affecting boolean,
  add column if not exists own_word text check (char_length(own_word) <= 60),
  add column if not exists responsibility text check (responsibility in
    ('person','office','policy','system','outside_government','no_one','not_sure')),
  add column if not exists appealed text check (appealed in
    ('yes_helped','yes_no_change','yes_worse','no','no_way_to_appeal'));

grant insert (gov_level, source_type, interaction_channel, occurred_when,
  impact_areas, severity, still_affecting, own_word, responsibility, appealed)
  on public.experiences to anon;
