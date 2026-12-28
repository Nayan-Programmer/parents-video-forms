-- ============================================================================
--  Winter Vacation Submission Portal
--  Shree Swaminarayan Gurukul International School, Gurugram
--
--  Paste this whole file into Supabase > SQL Editor > New query > Run.
--  It is safe to run again: nothing is dropped and no data is removed.
--
--  1. Tables            4. Row Level Security
--  2. Views             5. Private storage bucket
--  3. Functions         6. Starting list of activities
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.students (
  id          uuid primary key default gen_random_uuid(),
  member_id   text not null unique
              check (member_id ~ '^[A-Z0-9][A-Z0-9_-]{1,31}$'),
  full_name   text not null check (char_length(btrim(full_name)) between 2 and 120),
  class_name  text not null check (char_length(class_name) between 1 and 40),
  section     text check (char_length(section) between 1 and 10),
  -- true  = added by the school (CSV import or by hand): the authorised list
  -- false = created by a parent's submission while no school list was loaded
  on_roster   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.students is 'Student records. on_roster marks the authorised school list.';

create table if not exists public.activities (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 2 and 60),
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create unique index if not exists activities_name_key on public.activities (lower(name));

create table if not exists public.submissions (
  id            uuid primary key default gen_random_uuid(),
  -- The ID parents keep, e.g. WV-7K3M-Q9TX-2B
  public_id     text not null unique,
  student_id    uuid not null references public.students (id)   on delete restrict,
  activity_id   uuid not null references public.activities (id) on delete restrict,
  -- Details as they stood when the work was sent
  student_name  text not null,
  class_name    text not null,
  section       text,
  note          text check (char_length(note) <= 1000),
  -- 'uploading' rows are drafts. They are never shown to anyone as submitted.
  status        text not null default 'uploading' check (status in ('uploading', 'submitted')),
  created_at    timestamptz not null default now(),
  submitted_at  timestamptz,
  constraint submitted_has_time check ((status = 'submitted') = (submitted_at is not null))
);
create index if not exists submissions_submitted_idx on public.submissions (submitted_at desc) where status = 'submitted';
create index if not exists submissions_student_idx   on public.submissions (student_id);
create index if not exists submissions_activity_idx  on public.submissions (activity_id);
create index if not exists submissions_drafts_idx    on public.submissions (created_at) where status = 'uploading';

create table if not exists public.submission_files (
  id             uuid primary key default gen_random_uuid(),
  submission_id  uuid not null references public.submissions (id) on delete cascade,
  position       smallint not null,
  original_name  text not null check (char_length(original_name) between 1 and 255),
  storage_path   text not null unique,
  mime_type      text not null,
  kind           text not null check (kind in ('image', 'video', 'pdf', 'document')),
  size_bytes     bigint not null check (size_bytes > 0),
  -- 'uploaded' is set only after the server has checked the stored file
  status         text not null default 'pending' check (status in ('pending', 'uploaded')),
  created_at     timestamptz not null default now()
);
create index if not exists submission_files_submission_idx on public.submission_files (submission_id, position);

create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
comment on table public.admins is 'Staff allowed into /admin. A Supabase Auth login alone is not enough.';

-- Short-lived counters that slow down guessing of Member IDs and submission IDs
create table if not exists public.rate_limits (
  bucket        text primary key,
  hits          integer not null,
  window_start  timestamptz not null
);


-- ----------------------------------------------------------------------------
-- 2. VIEWS  (security_invoker = the caller's own access rules still apply)
-- ----------------------------------------------------------------------------

create or replace view public.submission_overview with (security_invoker = true) as
select s.id, s.public_id, s.student_id, st.member_id, s.student_name, s.class_name, s.section,
       s.activity_id, a.name as activity_name, s.note, s.submitted_at,
       coalesce(f.file_count, 0)  as file_count,
       coalesce(f.total_bytes, 0) as total_bytes
from public.submissions s
join public.students   st on st.id = s.student_id
join public.activities a  on a.id  = s.activity_id
left join lateral (
  select count(*)::int as file_count, sum(size_bytes)::bigint as total_bytes
  from public.submission_files where submission_id = s.id
) f on true
where s.status = 'submitted';

create or replace view public.student_overview with (security_invoker = true) as
select st.id, st.member_id, st.full_name, st.class_name, st.section, st.on_roster, st.created_at,
       count(s.id)::int     as submission_count,
       max(s.submitted_at)  as last_submitted_at
from public.students st
left join public.submissions s on s.student_id = st.id and s.status = 'submitted'
group by st.id;

create or replace view public.activity_overview with (security_invoker = true) as
select a.id, a.name, a.is_active, a.sort_order,
       count(s.id) filter (where s.status = 'submitted')::int as submission_count
from public.activities a
left join public.submissions s on s.activity_id = a.id
group by a.id;


-- ----------------------------------------------------------------------------
-- 3. FUNCTIONS
-- ----------------------------------------------------------------------------

-- Is the signed-in user an active admin? Used by every access rule below.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins where user_id = (select auth.uid()) and is_active
  );
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists students_touch on public.students;
create trigger students_touch before update on public.students
  for each row execute function public.touch_updated_at();

-- Dashboard numbers, counted from live rows.
create or replace function public.dashboard_stats()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'students',    (select count(distinct student_id) from public.submissions where status = 'submitted'),
    'submissions', (select count(*) from public.submissions where status = 'submitted'),
    'files',       (select count(*) from public.submission_files f
                      join public.submissions s on s.id = f.submission_id where s.status = 'submitted'),
    'bytes',       (select coalesce(sum(f.size_bytes), 0) from public.submission_files f
                      join public.submissions s on s.id = f.submission_id where s.status = 'submitted'),
    'roster',      (select count(*) from public.students where on_roster),
    'by_activity', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'count', submission_count)
                              order by submission_count desc, sort_order), '[]'::jsonb)
                      from public.activity_overview where is_active or submission_count > 0),
    'by_class',    (select coalesce(jsonb_agg(jsonb_build_object('name', class_name, 'count', n, 'students', st)), '[]'::jsonb)
                      from (select class_name, count(*) as n, count(distinct student_id) as st
                              from public.submissions where status = 'submitted' group by class_name) c)
  );
$$;

-- Creates a draft submission and all its file rows together, or nothing at all.
create or replace function public.create_submission_draft(
  p_public_id text, p_student uuid, p_activity uuid, p_note text, p_files jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.activities where id = p_activity and is_active) then
    raise exception 'ACTIVITY_CLOSED';
  end if;

  insert into public.submissions (public_id, student_id, activity_id, student_name, class_name, section, note)
  select p_public_id, st.id, p_activity, st.full_name, st.class_name, st.section, nullif(btrim(p_note), '')
  from public.students st where st.id = p_student
  returning id into v_id;

  if v_id is null then
    raise exception 'STUDENT_NOT_FOUND';
  end if;

  insert into public.submission_files (id, submission_id, position, original_name, storage_path, mime_type, kind, size_bytes)
  select f.id, v_id, f.position, f.original_name, f.storage_path, f.mime_type, f.kind, f.size_bytes
  from jsonb_to_recordset(p_files) as f(
    id uuid, position smallint, original_name text, storage_path text, mime_type text, kind text, size_bytes bigint
  );

  return v_id;
end $$;

-- Turns a draft into a real submission, only if every one of its files was verified.
create or replace function public.finalize_submission(p_submission uuid, p_student uuid, p_verified uuid[])
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  v_row public.submissions;
  v_total int;
  v_done int;
begin
  select * into v_row from public.submissions
  where id = p_submission and student_id = p_student for update;

  if not found then
    raise exception 'SUBMISSION_NOT_FOUND';
  end if;
  if v_row.status = 'submitted' then
    return v_row.submitted_at;   -- a repeated request gets the same answer
  end if;

  update public.submission_files set status = 'uploaded'
  where submission_id = p_submission and id = any (p_verified);

  select count(*), count(*) filter (where status = 'uploaded') into v_total, v_done
  from public.submission_files where submission_id = p_submission;

  if v_total = 0 or v_done <> v_total then
    raise exception 'FILES_INCOMPLETE';
  end if;

  update public.submissions set status = 'submitted', submitted_at = now()
  where id = p_submission returning submitted_at into v_row.submitted_at;
  return v_row.submitted_at;
end $$;

-- Counts one hit and says whether the caller is still within the limit.
create or replace function public.hit_rate_limit(p_bucket text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_hits int;
begin
  insert into public.rate_limits as r (bucket, hits, window_start) values (p_bucket, 1, now())
  on conflict (bucket) do update set
    hits         = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_limit;
end $$;


-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
--    Browsers with only the public key can read and write nothing.
--    Parents go through the website's server, which checks every request.
--    Admins sign in, and these rules decide what they may do.
-- ----------------------------------------------------------------------------

alter table public.students         enable row level security;
alter table public.activities       enable row level security;
alter table public.submissions      enable row level security;
alter table public.submission_files enable row level security;
alter table public.admins           enable row level security;
alter table public.rate_limits      enable row level security;

revoke all on public.students, public.activities, public.submissions, public.submission_files,
              public.admins, public.rate_limits,
              public.submission_overview, public.student_overview, public.activity_overview
  from anon, authenticated;

grant select, insert, update, delete on public.students, public.activities to authenticated;
grant select, delete on public.submissions to authenticated;
grant select on public.submission_files, public.admins,
                public.submission_overview, public.student_overview, public.activity_overview to authenticated;
grant all on public.students, public.activities, public.submissions, public.submission_files,
             public.admins, public.rate_limits,
             public.submission_overview, public.student_overview, public.activity_overview to service_role;

drop policy if exists "Admins manage students" on public.students;
create policy "Admins manage students" on public.students
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Admins manage activities" on public.activities;
create policy "Admins manage activities" on public.activities
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Admins read submissions" on public.submissions;
create policy "Admins read submissions" on public.submissions
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "Admins delete submissions" on public.submissions;
create policy "Admins delete submissions" on public.submissions
  for delete to authenticated using ((select public.is_admin()));

drop policy if exists "Admins read files" on public.submission_files;
create policy "Admins read files" on public.submission_files
  for select to authenticated using ((select public.is_admin()));

-- A signed-in user can see only their own row, so the site can check who they are.
drop policy if exists "Admins read own row" on public.admins;
create policy "Admins read own row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

-- rate_limits has no policy on purpose: only the server may touch it.

revoke execute on function public.is_admin(), public.dashboard_stats(), public.touch_updated_at(),
  public.create_submission_draft(text, uuid, uuid, text, jsonb),
  public.finalize_submission(uuid, uuid, uuid[]),
  public.hit_rate_limit(text, int, int)
  from public, anon, authenticated;
grant execute on function public.is_admin(), public.dashboard_stats() to authenticated;
grant execute on function
  public.create_submission_draft(text, uuid, uuid, text, jsonb),
  public.finalize_submission(uuid, uuid, uuid[]),
  public.hit_rate_limit(text, int, int)
  to service_role;


-- ----------------------------------------------------------------------------
-- 5. PRIVATE STORAGE BUCKET
--    file_size_limit is left empty so the project-wide limit applies
--    (Storage > Settings). The website applies its own per-type limits too.
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('winter-submissions', 'winter-submissions', false, null, array[
  'image/jpeg', 'image/png', 'image/webp',
  'video/mp4', 'video/quicktime', 'video/webm',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.text'
])
on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins read winter submissions" on storage.objects;
create policy "Admins read winter submissions" on storage.objects
  for select to authenticated
  using (bucket_id = 'winter-submissions' and (select public.is_admin()));

drop policy if exists "Admins delete winter submissions" on storage.objects;
create policy "Admins delete winter submissions" on storage.objects
  for delete to authenticated
  using (bucket_id = 'winter-submissions' and (select public.is_admin()));

-- There is no insert policy: files arrive only through one-time signed upload
-- links that the website creates after checking the student.


-- ----------------------------------------------------------------------------
-- 6. STARTING ACTIVITIES  (only when the table is empty; edit later in /admin)
-- ----------------------------------------------------------------------------

insert into public.activities (name, sort_order)
select * from (values
  ('English', 10), ('Hindi', 20), ('Mathematics', 30), ('Science', 40),
  ('Social Science', 50), ('Sanskrit', 60), ('Art & Craft', 70), ('Robotics', 80),
  ('Computer', 90), ('General Activities', 100), ('Other', 110)
) as seed(name, sort_order)
where not exists (select 1 from public.activities);

-- Tell the API about the new tables right away
notify pgrst, 'reload schema';
