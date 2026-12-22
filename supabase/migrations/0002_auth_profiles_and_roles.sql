-- ============================================================================
-- EventRanker — Phase 3 Additive Migration
-- Migration: 0002_auth_profiles_and_roles.sql
-- Non-destructive & idempotent:
--   - Adds 'organizer' role to public.user_role enum
--   - Adds onboarding_completed flag to public.profiles
--   - Auto-creates public.profiles on auth.users signup (strictly student role)
--   - Adds organizer-scoped RLS policies on public.events (pending only)
--   - Prevents duplicate profile creation & client-side role escalation
-- ============================================================================

-- 1. Add 'organizer' role safely (non-destructive)
alter type public.user_role add value if not exists 'organizer';

-- 2. Add onboarding tracking column safely
alter table public.profiles
  add column if not exists onboarding_completed boolean not null default false;

-- 3. Auto-provision profile on new auth.users row (always student, unauthorized)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fallback_name text;
begin
  fallback_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  insert into public.profiles (id, email, full_name, role, is_authorized, onboarding_completed)
  values (
    new.id,
    new.email,
    fallback_name,
    'student',
    false,
    false
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Organizer RLS policies on public.events (strictly own events, pending on insert)
-- Uses ::text comparison so this entire migration runs safely in a single
-- transaction right after ALTER TYPE ... ADD VALUE (avoids Postgres 55P04).
drop policy if exists events_organizer_read_own on public.events;
create policy events_organizer_read_own on public.events
  for select to authenticated
  using (
    public.current_user_role()::text = 'organizer'
    and created_by = (select auth.uid())
  );

drop policy if exists events_organizer_insert_pending on public.events;
create policy events_organizer_insert_pending on public.events
  for insert to authenticated
  with check (
    public.current_user_role()::text = 'organizer'
    and created_by = (select auth.uid())
    and verification_status = 'pending'
    and credibility_score is null
    and is_demo = false
  );

drop policy if exists events_organizer_update_own on public.events;
create policy events_organizer_update_own on public.events
  for update to authenticated
  using (
    public.current_user_role()::text = 'organizer'
    and created_by = (select auth.uid())
  )
  with check (
    public.current_user_role()::text = 'organizer'
    and created_by = (select auth.uid())
  );
