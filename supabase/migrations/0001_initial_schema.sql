-- ============================================================================
-- EventRanker — Initial PostgreSQL Schema (Supabase)
-- Migration: 0001_initial_schema.sql
-- Covers:
--   - Roles: student, college_admin, platform_admin
--   - Colleges & profiles (linked to auth.users)
--   - Multi-source discovery & canonical duplicate prevention
--   - Credibility scoring + human review workflow
--   - Event lifecycle: registration_open -> registration_closed -> ongoing -> completed -> archived
--   - Preserved participation records & private certificate metadata (ON DELETE RESTRICT)
--   - Teams, bookmarks, achievements, notices, approval/leave requests
--   - Free-tier API usage tracking & discovery cache
--   - Row-Level Security (RLS) enabled on EVERY public table
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('student', 'college_admin', 'platform_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.event_lifecycle as enum (
    'registration_open',
    'registration_closed',
    'ongoing',
    'completed',
    'archived'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.verification_status as enum (
    'pending',
    'verified',
    'needs_review',
    'rejected'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.event_mode as enum ('online', 'offline', 'hybrid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.participation_status as enum (
    'applied',
    'shortlisted',
    'registered',
    'submitted',
    'completed',
    'withdrawn'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.request_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.approval_kind as enum ('hackathon_participation', 'duty_leave', 'certificate_verification');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.api_provider as enum ('tavily', 'gemini');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. COLLEGES & PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  official_domain text not null unique,
  city text,
  state text,
  country text not null default 'India',
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role public.user_role not null default 'student',
  college_id uuid references public.colleges(id) on delete set null,
  student_identifier text,
  department text,
  degree text,
  graduation_year smallint check (graduation_year is null or graduation_year between 2020 and 2035),
  location text,
  skills text[] not null default '{}',
  interests text[] not null default '{}',
  preferred_modes public.event_mode[] not null default '{online,hybrid,offline}',
  is_authorized boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_college_id on public.profiles(college_id);
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_skills_gin on public.profiles using gin(skills);

-- ----------------------------------------------------------------------------
-- 3. RLS HELPER FUNCTIONS (initPlan-safe, locked search_path)
-- ----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid())
$$;

create or replace function public.current_user_college_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select college_id from public.profiles where id = (select auth.uid())
$$;

-- ----------------------------------------------------------------------------
-- 4. EVENT SOURCES & CANONICAL EVENTS (DEDUP + LIFECYCLE + VERIFICATION)
-- ----------------------------------------------------------------------------
create table if not exists public.event_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,           -- e.g., Unstop, Devpost, Devfolio, Hack2skill, College Website
  base_domain text not null unique,
  trust_tier smallint not null default 3 check (trust_tier between 1 and 5),
  is_active boolean not null default true,
  last_crawled_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  organizer_name text not null,
  college_id uuid references public.colleges(id) on delete set null,
  primary_source_id uuid references public.event_sources(id) on delete set null,
  canonical_url text not null,
  -- SHA-256 of normalized URL (lowercased host, stripped tracking params & trailing slash)
  canonical_url_hash text not null unique,
  -- Deterministic fingerprint: normalized(title) + '|' + normalized(organizer) + '|' + start_date(YYYY-MM)
  dedup_fingerprint text not null,
  summary text not null default '',
  description text not null default '',
  mode public.event_mode not null default 'online',
  location text,
  registration_deadline timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  team_size_min smallint not null default 1 check (team_size_min >= 1),
  team_size_max smallint not null default 4 check (team_size_max >= team_size_min),
  constraint chk_events_dates check (ends_at is null or starts_at is null or ends_at >= starts_at),
  eligibility_text text,
  prize_pool_text text,
  tags text[] not null default '{}',
  required_skills text[] not null default '{}',
  lifecycle_status public.event_lifecycle not null default 'registration_open',
  verification_status public.verification_status not null default 'pending',
  credibility_score smallint check (credibility_score is null or credibility_score between 0 and 100),
  credibility_evidence jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  archived_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(organizer_name, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'C')
  ) stored
);

create index if not exists idx_events_dedup_fingerprint on public.events(dedup_fingerprint);
create index if not exists idx_events_lifecycle_verification on public.events(lifecycle_status, verification_status);
create index if not exists idx_events_open_verified
  on public.events(registration_deadline asc nulls last)
  where lifecycle_status = 'registration_open' and verification_status = 'verified';
create index if not exists idx_events_college_id on public.events(college_id);
create index if not exists idx_events_tags_gin on public.events using gin(tags);
create index if not exists idx_events_search_gin on public.events using gin(search_vector);

-- Maps duplicate listings from multiple platforms to one canonical event.
create table if not exists public.event_source_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  source_id uuid references public.event_sources(id) on delete set null,
  source_url text not null,
  source_url_hash text not null unique,
  discovered_via text not null default 'tavily',
  raw_snippet text,
  discovered_at timestamptz not null default now()
);

create index if not exists idx_event_source_links_event_id on public.event_source_links(event_id);

-- Human verification audit trail for uncertain/suspicious events.
create table if not exists public.event_reviews (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  previous_status public.verification_status not null,
  new_status public.verification_status not null,
  notes text not null,
  evidence_checked jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_event_reviews_event_id on public.event_reviews(event_id);

-- ----------------------------------------------------------------------------
-- 5. STUDENT WORKSPACE: BOOKMARKS, PARTICIPATIONS, TEAMS, CERTIFICATES, ACHIEVEMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

-- ON DELETE RESTRICT preserves participation records even if event is archived.
create table if not exists public.participations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  event_id uuid not null references public.events(id) on delete restrict,
  college_id uuid references public.colleges(id) on delete set null,
  status public.participation_status not null default 'applied',
  team_name text,
  role_in_team text,
  submission_url text,
  outcome text,
  notes text,
  applied_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, event_id)
);

create index if not exists idx_participations_user_id on public.participations(user_id);
create index if not exists idx_participations_event_id on public.participations(event_id);
create index if not exists idx_participations_college_id on public.participations(college_id);

create table if not exists public.team_posts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  looking_for_skills text[] not null default '{}',
  open_slots smallint not null default 1 check (open_slots >= 0 and open_slots <= 10),
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_team_posts_event_id on public.team_posts(event_id);

create table if not exists public.team_members (
  team_post_id uuid not null references public.team_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_label text,
  joined_at timestamptz not null default now(),
  primary key (team_post_id, user_id)
);

-- Private certificate metadata; binary stored in PRIVATE Supabase Storage bucket "certificates".
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  participation_id uuid references public.participations(id) on delete restrict,
  title text not null,
  issuer_name text not null,
  storage_bucket text not null default 'certificates' check (storage_bucket = 'certificates'),
  -- Convention: <user_id>/<certificate_id>/<sanitized_filename>
  storage_path text not null unique check (
    storage_path not like '%..%'
    and split_part(storage_path, '/', 1) = user_id::text
    and split_part(storage_path, '/', 2) <> ''
    and split_part(storage_path, '/', 3) <> ''
  ),
  mime_type text not null check (mime_type in ('application/pdf', 'image/png', 'image/jpeg')),
  byte_size integer not null check (byte_size > 0 and byte_size <= 2097152),
  sha256_checksum text not null check (sha256_checksum ~ '^[0-9a-f]{64}$'),
  issued_at date,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_certificates_user_id on public.certificates(user_id);
create index if not exists idx_certificates_event_id on public.certificates(event_id);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  participation_id uuid references public.participations(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  title text not null,
  category text not null default 'award', -- award, finalist, winner, track_prize, milestone
  description text,
  awarded_at date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_achievements_user_id on public.achievements(user_id);

-- ----------------------------------------------------------------------------
-- 6. COLLEGE MANAGEMENT: NOTICES & APPROVAL / LEAVE REQUESTS
-- ----------------------------------------------------------------------------
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  event_id uuid references public.events(id) on delete set null,
  title text not null,
  body text not null,
  is_pinned boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notices_college_id on public.notices(college_id);

create table if not exists public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  kind public.approval_kind not null,
  reason text not null,
  start_date date,
  end_date date,
  constraint chk_approval_dates check (end_date is null or start_date is null or end_date >= start_date),
  status public.request_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_approval_requests_college_status on public.approval_requests(college_id, status);
create index if not exists idx_approval_requests_student_id on public.approval_requests(student_id);

-- ----------------------------------------------------------------------------
-- 7. FREE-TIER API BUDGETS, DISCOVERY CACHE & AUDIT LOGS
-- ----------------------------------------------------------------------------
create table if not exists public.discovery_cache (
  cache_key text primary key,
  provider public.api_provider not null,
  query_text text not null,
  payload jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_discovery_cache_expires_at on public.discovery_cache(expires_at);

create table if not exists public.api_usage_logs (
  id uuid primary key default gen_random_uuid(),
  provider public.api_provider not null,
  endpoint text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  cache_hit boolean not null default false,
  credits_used integer not null default 1 check (credits_used >= 0),
  tokens_estimated integer,
  status_code smallint,
  latency_ms integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_usage_provider_created on public.api_usage_logs(provider, created_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- ----------------------------------------------------------------------------
-- 8. UPDATED_AT & SECURITY GUARD TRIGGERS
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Prevent privilege escalation & cross-college hopping via direct profile updates.
-- Service-role (auth.uid() is null) and platform_admin bypass this guard.
create or replace function public.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_role public.user_role;
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  caller_role := public.current_user_role();
  if caller_role = 'platform_admin' then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Only platform_admin may change role';
  end if;

  if new.college_id is distinct from old.college_id then
    raise exception 'Only platform_admin may change college_id';
  end if;

  if new.is_authorized is distinct from old.is_authorized then
    if not (
      caller_role = 'college_admin'
      and old.college_id is not null
      and old.college_id = public.current_user_college_id()
    ) then
      raise exception 'Not authorized to change is_authorized';
    end if;
  end if;

  if new.email is distinct from old.email then
    raise exception 'Email updates must flow through Auth';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_sensitive on public.profiles;
create trigger trg_profiles_guard_sensitive
  before update on public.profiles
  for each row execute function public.guard_profile_sensitive_columns();

-- Prevent college_admin from self-verifying events or tampering with credibility fields,
-- trigger re-verification when verified event details change, and stamp archived_at
-- when lifecycle moves to archived.
create or replace function public.guard_event_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.lifecycle_status = 'archived' and new.archived_at is null then
    new.archived_at := now();
  end if;

  if (select auth.uid()) is null then
    return new;
  end if;

  if public.current_user_role() = 'platform_admin' then
    return new;
  end if;

  if new.verification_status is distinct from old.verification_status
     or new.credibility_score is distinct from old.credibility_score
     or new.credibility_evidence is distinct from old.credibility_evidence
     or new.is_demo is distinct from old.is_demo then
    raise exception 'Only platform_admin may modify verification or credibility fields';
  end if;

  if new.college_id is distinct from old.college_id then
    raise exception 'Only platform_admin may reassign event college_id';
  end if;

  -- Any substantive change to a verified event by a non-platform_admin forces re-verification.
  if old.verification_status = 'verified' and (
       new.title is distinct from old.title
       or new.slug is distinct from old.slug
       or new.organizer_name is distinct from old.organizer_name
       or new.primary_source_id is distinct from old.primary_source_id
       or new.canonical_url is distinct from old.canonical_url
       or new.canonical_url_hash is distinct from old.canonical_url_hash
       or new.dedup_fingerprint is distinct from old.dedup_fingerprint
       or new.summary is distinct from old.summary
       or new.description is distinct from old.description
       or new.mode is distinct from old.mode
       or new.location is distinct from old.location
       or new.registration_deadline is distinct from old.registration_deadline
       or new.starts_at is distinct from old.starts_at
       or new.ends_at is distinct from old.ends_at
       or new.team_size_min is distinct from old.team_size_min
       or new.team_size_max is distinct from old.team_size_max
       or new.eligibility_text is distinct from old.eligibility_text
       or new.prize_pool_text is distinct from old.prize_pool_text
       or new.tags is distinct from old.tags
       or new.required_skills is distinct from old.required_skills
     ) then
    new.verification_status := 'needs_review';
    new.credibility_score := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_events_guard_sensitive on public.events;
create trigger trg_events_guard_sensitive
  before update on public.events
  for each row execute function public.guard_event_sensitive_columns();

-- Prevent student tampering with participation college_id or verified certificate metadata.
create or replace function public.guard_certificate_verification_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  if public.current_user_role() = 'platform_admin' then
    return new;
  end if;

  if new.user_id is distinct from old.user_id
     or new.storage_bucket is distinct from old.storage_bucket
     or new.storage_path is distinct from old.storage_path
     or new.sha256_checksum is distinct from old.sha256_checksum then
    raise exception 'Certificate ownership and storage identity are immutable';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_certificates_guard_immutable on public.certificates;
create trigger trg_certificates_guard_immutable
  before update on public.certificates
  for each row execute function public.guard_certificate_verification_columns();

do $$
declare tbl text;
begin
  for tbl in
    select unnest(array[
      'colleges', 'profiles', 'events', 'participations',
      'team_posts', 'notices', 'approval_requests'
    ])
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl, tbl
    );
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 9. ROW-LEVEL SECURITY (RLS) ON EVERY PUBLIC TABLE
-- ----------------------------------------------------------------------------
alter table public.colleges enable row level security;
alter table public.profiles enable row level security;
alter table public.event_sources enable row level security;
alter table public.events enable row level security;
alter table public.event_source_links enable row level security;
alter table public.event_reviews enable row level security;
alter table public.bookmarks enable row level security;
alter table public.participations enable row level security;
alter table public.team_posts enable row level security;
alter table public.team_members enable row level security;
alter table public.certificates enable row level security;
alter table public.achievements enable row level security;
alter table public.notices enable row level security;
alter table public.approval_requests enable row level security;
alter table public.discovery_cache enable row level security;
alter table public.api_usage_logs enable row level security;
alter table public.audit_logs enable row level security;

-- Colleges: readable by authenticated users; managed by platform_admin.
drop policy if exists colleges_read_auth on public.colleges;
create policy colleges_read_auth on public.colleges
  for select to authenticated using (true);
drop policy if exists colleges_admin_all on public.colleges;
create policy colleges_admin_all on public.colleges
  for all to authenticated
  using (public.current_user_role() = 'platform_admin')
  with check (public.current_user_role() = 'platform_admin');

-- Profiles: self read/update; same-college admin read/authorize; platform_admin all.
-- Sensitive columns (role, college_id, is_authorized, email) are additionally guarded by
-- trg_profiles_guard_sensitive.
drop policy if exists profiles_read_own_or_admin on public.profiles;
create policy profiles_read_own_or_admin on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id is not null
      and college_id = public.current_user_college_id()
    )
  );
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id is not null
      and college_id = public.current_user_college_id()
    )
  )
  with check (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id is not null
      and college_id = public.current_user_college_id()
    )
  );

-- Event sources: readable by authenticated; managed by platform_admin.
drop policy if exists event_sources_read on public.event_sources;
create policy event_sources_read on public.event_sources
  for select to authenticated using (true);
drop policy if exists event_sources_admin on public.event_sources;
create policy event_sources_admin on public.event_sources
  for all to authenticated
  using (public.current_user_role() = 'platform_admin')
  with check (public.current_user_role() = 'platform_admin');

-- Events: public can read verified events (and archived verified events) or demo rows;
-- college_admin can insert pending events for their own college only; platform_admin has full access.
-- No DELETE policy for non-platform_admin; ON DELETE RESTRICT preserves student history.
drop policy if exists events_public_read_verified on public.events;
create policy events_public_read_verified on public.events
  for select to anon, authenticated
  using (verification_status = 'verified' or is_demo = true);
drop policy if exists events_admin_read_all on public.events;
create policy events_admin_read_all on public.events
  for select to authenticated
  using (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id is not null
      and college_id = public.current_user_college_id()
    )
  );
drop policy if exists events_college_insert on public.events;
create policy events_college_insert on public.events
  for insert to authenticated
  with check (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id is not null
      and college_id = public.current_user_college_id()
      and verification_status = 'pending'
      and credibility_score is null
      and is_demo = false
    )
  );
drop policy if exists events_admin_update on public.events;
create policy events_admin_update on public.events
  for update to authenticated
  using (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id is not null
      and college_id = public.current_user_college_id()
    )
  )
  with check (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id is not null
      and college_id = public.current_user_college_id()
    )
  );

-- Event source links & reviews: readable by admins; source links also visible on verified events
-- and to college_admin for their own college's events.
drop policy if exists event_source_links_read on public.event_source_links;
create policy event_source_links_read on public.event_source_links
  for select to authenticated
  using (
    public.current_user_role() = 'platform_admin'
    or exists (
      select 1 from public.events e
      where e.id = event_id
        and (
          e.verification_status = 'verified'
          or (
            public.current_user_role() = 'college_admin'
            and e.college_id is not null
            and e.college_id = public.current_user_college_id()
          )
        )
    )
  );
drop policy if exists event_reviews_admin_only on public.event_reviews;
create policy event_reviews_admin_only on public.event_reviews
  for all to authenticated
  using (public.current_user_role() = 'platform_admin')
  with check (public.current_user_role() = 'platform_admin');

-- Bookmarks: owner only.
drop policy if exists bookmarks_owner_all on public.bookmarks;
create policy bookmarks_owner_all on public.bookmarks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Participations: owner, same-college admin, or platform_admin.
-- Student insert must match caller's own college_id (prevents cross-college spoofing).
drop policy if exists participations_read on public.participations;
create policy participations_read on public.participations
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id is not null
      and college_id = public.current_user_college_id()
    )
  );
drop policy if exists participations_owner_write on public.participations;
create policy participations_owner_write on public.participations
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and college_id is not distinct from public.current_user_college_id()
  );
drop policy if exists participations_owner_update on public.participations;
create policy participations_owner_update on public.participations
  for update to authenticated
  using (user_id = (select auth.uid()) or public.current_user_role() = 'platform_admin')
  with check (
    public.current_user_role() = 'platform_admin'
    or (
      user_id = (select auth.uid())
      and college_id is not distinct from public.current_user_college_id()
    )
  );

-- Team posts & members.
drop policy if exists team_posts_read_auth on public.team_posts;
create policy team_posts_read_auth on public.team_posts
  for select to authenticated using (true);
drop policy if exists team_posts_owner_write on public.team_posts;
create policy team_posts_owner_write on public.team_posts
  for all to authenticated
  using (creator_id = (select auth.uid()) or public.current_user_role() = 'platform_admin')
  with check (creator_id = (select auth.uid()) or public.current_user_role() = 'platform_admin');

drop policy if exists team_members_read_auth on public.team_members;
create policy team_members_read_auth on public.team_members
  for select to authenticated using (true);
drop policy if exists team_members_self_write on public.team_members;
create policy team_members_self_write on public.team_members
  for all to authenticated
  using (user_id = (select auth.uid()) or public.current_user_role() = 'platform_admin')
  with check (user_id = (select auth.uid()) or public.current_user_role() = 'platform_admin');

-- Certificates: private — owner, same-college admin, platform_admin.
-- Student inserts must match their own folder prefix and cannot self-verify.
drop policy if exists certificates_read_private on public.certificates;
create policy certificates_read_private on public.certificates
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and exists (
        select 1 from public.profiles p
        where p.id = user_id
          and p.college_id is not null
          and p.college_id = public.current_user_college_id()
      )
    )
  );
drop policy if exists certificates_owner_insert on public.certificates;
create policy certificates_owner_insert on public.certificates
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and storage_bucket = 'certificates'
    and split_part(storage_path, '/', 1) = (select auth.uid())::text
    and verified_by is null
    and verified_at is null
  );
drop policy if exists certificates_admin_verify on public.certificates;
create policy certificates_admin_verify on public.certificates
  for update to authenticated
  using (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and exists (
        select 1 from public.profiles p
        where p.id = user_id
          and p.college_id is not null
          and p.college_id = public.current_user_college_id()
      )
    )
  )
  with check (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and exists (
        select 1 from public.profiles p
        where p.id = user_id
          and p.college_id is not null
          and p.college_id = public.current_user_college_id()
      )
    )
  );

-- Achievements: owner, same-college admin, platform_admin.
drop policy if exists achievements_read on public.achievements;
create policy achievements_read on public.achievements
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and exists (
        select 1 from public.profiles p
        where p.id = user_id
          and p.college_id is not null
          and p.college_id = public.current_user_college_id()
      )
    )
  );
drop policy if exists achievements_admin_write on public.achievements;
create policy achievements_admin_write on public.achievements
  for all to authenticated
  using (public.current_user_role() = 'platform_admin')
  with check (public.current_user_role() = 'platform_admin');

-- Notices: scoped to college_id.
drop policy if exists notices_read_college on public.notices;
create policy notices_read_college on public.notices
  for select to authenticated
  using (
    (college_id = public.current_user_college_id() and public.current_user_college_id() is not null)
    or public.current_user_role() = 'platform_admin'
  );
drop policy if exists notices_college_admin_write on public.notices;
create policy notices_college_admin_write on public.notices
  for all to authenticated
  using (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id = public.current_user_college_id()
    )
  )
  with check (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id = public.current_user_college_id()
    )
  );

-- Approval requests: student sees own & inserts strictly as pending; college_admin manages same-college.
drop policy if exists approval_requests_read on public.approval_requests;
create policy approval_requests_read on public.approval_requests
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id = public.current_user_college_id()
    )
  );
drop policy if exists approval_requests_student_insert on public.approval_requests;
create policy approval_requests_student_insert on public.approval_requests
  for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and college_id = public.current_user_college_id()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );
drop policy if exists approval_requests_admin_update on public.approval_requests;
create policy approval_requests_admin_update on public.approval_requests
  for update to authenticated
  using (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id = public.current_user_college_id()
    )
  )
  with check (
    public.current_user_role() = 'platform_admin'
    or (
      public.current_user_role() = 'college_admin'
      and college_id = public.current_user_college_id()
    )
  );

-- Discovery cache, API usage logs, audit logs: platform_admin only.
drop policy if exists discovery_cache_admin_only on public.discovery_cache;
create policy discovery_cache_admin_only on public.discovery_cache
  for all to authenticated
  using (public.current_user_role() = 'platform_admin')
  with check (public.current_user_role() = 'platform_admin');

drop policy if exists api_usage_logs_admin_only on public.api_usage_logs;
create policy api_usage_logs_admin_only on public.api_usage_logs
  for all to authenticated
  using (public.current_user_role() = 'platform_admin')
  with check (public.current_user_role() = 'platform_admin');

drop policy if exists audit_logs_admin_only on public.audit_logs;
create policy audit_logs_admin_only on public.audit_logs
  for all to authenticated
  using (public.current_user_role() = 'platform_admin')
  with check (public.current_user_role() = 'platform_admin');

-- ----------------------------------------------------------------------------
-- 10. PRIVATE STORAGE BUCKET (Supabase Storage)
-- Bucket name: certificates (public = false)
-- Allowed MIME types: application/pdf, image/png, image/jpeg
-- File size limit: 2 MB (2097152 bytes)
-- Storage object path convention: <user_id>/<certificate_id>/<filename>
-- No UPDATE/DELETE policies granted to authenticated users so verified
-- certificate binaries cannot be silently overwritten or removed.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'certificates',
  'certificates',
  false,
  2097152,
  array['application/pdf', 'image/png', 'image/jpeg']
)
on conflict (id) do nothing;

-- Storage RLS policies (must be 3 segments: <user_id>/<certificate_id>/<filename>)
drop policy if exists certificates_bucket_owner_upload on storage.objects;
create policy certificates_bucket_owner_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'certificates'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and coalesce((storage.foldername(name))[2], '') <> ''
    and array_length(storage.foldername(name), 1) = 2
    and name not like '%..%'
  );

drop policy if exists certificates_bucket_owner_read on storage.objects;
create policy certificates_bucket_owner_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'certificates'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.current_user_role() = 'platform_admin'
      or (
        public.current_user_role() = 'college_admin'
        and exists (
          select 1 from public.profiles p
          where p.id::text = (storage.foldername(name))[1]
            and p.college_id is not null
            and p.college_id = public.current_user_college_id()
        )
      )
    )
  );
