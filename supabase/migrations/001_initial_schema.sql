-- ==============================================================================
-- IGNITE 2027 — CIE Startup Day Registration & Management Platform
-- Complete PostgreSQL Schema for Supabase
-- Run this migration in the Supabase SQL Editor or via Supabase CLI.
-- ==============================================================================

-- Enable required extensions
create extension if not exists "pgcrypto";

-- ==============================================================================
-- 1. EVENTS (Editable event configuration)
-- ==============================================================================
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text not null default 'Where Student Ideas Become Ventures',
  organization text not null default 'Centre for Innovation and Entrepreneurship',
  description text,
  event_date timestamptz,
  registration_deadline timestamptz,
  venue text not null default 'Main Auditorium & Innovation Hub',
  contact_email text not null default 'cie.info.events@gmail.com',
  contact_phone text,
  min_team_size integer not null default 2 check (min_team_size >= 1),
  max_team_size integer not null default 4 check (max_team_size >= min_team_size),
  categories jsonb not null default '["FinTech", "EdTech", "HealthTech", "AI & DeepTech", "Sustainability", "Social Impact", "Hardware & IoT", "Consumer & SaaS"]'::jsonb,
  is_registration_open boolean not null default true,
  id_prefix text not null default 'IGN-2027',
  next_sequence integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ==============================================================================
-- 2. ADMINS (Authorized administrator records — NO public signup)
-- ==============================================================================
create table if not exists public.admins (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'organizer' check (role in ('super_admin', 'organizer', 'verifier')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ensure columns exist if an older admins table was already present
alter table public.admins add column if not exists full_name text not null default 'Admin';
alter table public.admins add column if not exists role text not null default 'organizer';
alter table public.admins add column if not exists is_active boolean not null default true;

-- ==============================================================================
-- 3. TEAMS (Team registrations)
-- ==============================================================================
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  registration_id text unique, -- Assigned ONLY after email verification (e.g. IGN-2027-0001)
  team_name text not null,
  project_title text not null,
  category text not null,
  problem_statement text not null,
  proposed_solution text not null,
  short_description text not null,
  -- Team leader details
  leader_name text not null,
  leader_email text not null,
  leader_phone text not null,
  college text not null,
  department text not null,
  academic_year text not null,
  -- Status tracking (verification and confirmation are strictly separate)
  email_verified boolean not null default false,
  email_verified_at timestamptz,
  registration_status text not null default 'pending_verification'
    check (registration_status in ('pending_verification', 'confirmed', 'cancelled')),
  terms_accepted boolean not null default false,
  terms_accepted_at timestamptz,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Prevent duplicate team leader email per event (active registrations)
  constraint teams_unique_event_leader_email unique (event_id, leader_email)
);

create index if not exists idx_teams_event_id on public.teams(event_id);
create index if not exists idx_teams_status on public.teams(registration_status);
create index if not exists idx_teams_department on public.teams(department);
create index if not exists idx_teams_academic_year on public.teams(academic_year);
create index if not exists idx_teams_category on public.teams(category);
create index if not exists idx_teams_registration_id on public.teams(registration_id);
create index if not exists idx_teams_created_at on public.teams(created_at desc);

-- ==============================================================================
-- 4. TEAM MEMBERS
-- ==============================================================================
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  member_name text not null,
  member_email text not null,
  department text not null,
  academic_year text not null,
  is_leader boolean not null default false,
  created_at timestamptz not null default now(),
  constraint team_members_unique_team_email unique (team_id, member_email)
);

create index if not exists idx_team_members_team_id on public.team_members(team_id);
create index if not exists idx_team_members_email on public.team_members(member_email);

-- ==============================================================================
-- 5. EMAIL VERIFICATIONS (Hashed tokens/OTPs, expiry, one-time use)
-- ==============================================================================
create table if not exists public.email_verifications (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  email text not null,
  token_hash text not null unique,
  otp_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_email_verifications_team_id on public.email_verifications(team_id);
create index if not exists idx_email_verifications_token_hash on public.email_verifications(token_hash);

-- ==============================================================================
-- 6. REGISTRATION PASSES (Unique QR references — NO PII inside QR payload)
-- ==============================================================================
create table if not exists public.registration_passes (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  registration_id text not null unique,
  pass_token text not null unique, -- Opaque signed reference stored in QR code
  is_active boolean not null default true,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_reason text,
  last_scanned_at timestamptz,
  last_scanned_by uuid references public.admins(id) on delete set null
);

create index if not exists idx_registration_passes_team_id on public.registration_passes(team_id);
create index if not exists idx_registration_passes_token on public.registration_passes(pass_token);

-- ==============================================================================
-- 7. EMAIL LOGS (Delivery history, retries, and error tracking)
-- ==============================================================================
create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  team_id uuid references public.teams(id) on delete set null,
  recipient_email text not null,
  email_type text not null check (email_type in ('verification', 'confirmation', 'cancellation', 'resend_confirmation')),
  provider_message_id text,
  status text not null check (status in ('sent', 'failed', 'queued')),
  error_message text,
  sent_at timestamptz not null default now()
);

create index if not exists idx_email_logs_team_id on public.email_logs(team_id);
create index if not exists idx_email_logs_type_status on public.email_logs(email_type, status);

-- ==============================================================================
-- 8. AUDIT LOGS (Administrative actions trail)
-- ==============================================================================
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.admins(id) on delete set null,
  admin_email text,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_admin_id on public.audit_logs(admin_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- ==============================================================================
-- UPDATED_AT TRIGGER
-- ==============================================================================
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at before update on public.events
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_admins_updated_at on public.admins;
create trigger trg_admins_updated_at before update on public.admins
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_teams_updated_at on public.teams;
create trigger trg_teams_updated_at before update on public.teams
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- ATOMIC REGISTRATION ID GENERATOR (Race-condition safe)
-- ==============================================================================
create or replace function public.confirm_team_registration(
  p_team_id uuid,
  p_pass_token text
)
returns table (
  assigned_registration_id text,
  team_status text
) language plpgsql security definer as $$
declare
  v_event_id uuid;
  v_existing_reg_id text;
  v_prefix text;
  v_seq integer;
  v_reg_id text;
begin
  select event_id, registration_id
    into v_event_id, v_existing_reg_id
  from public.teams
  where id = p_team_id
  for update;

  if not found then
    raise exception 'Team not found';
  end if;

  -- If already assigned, return existing ID idempotently
  if v_existing_reg_id is not null then
    return query select v_existing_reg_id, 'confirmed'::text;
    return;
  end if;

  -- Atomically increment event sequence
  update public.events
    set next_sequence = next_sequence + 1
    where id = v_event_id
    returning id_prefix, next_sequence - 1
    into v_prefix, v_seq;

  v_reg_id := v_prefix || '-' || lpad(v_seq::text, 4, '0');

  update public.teams
    set registration_id = v_reg_id,
        email_verified = true,
        email_verified_at = coalesce(email_verified_at, now()),
        registration_status = 'confirmed',
        confirmed_at = now()
    where id = p_team_id;

  -- Deactivate any previous passes for this team
  update public.registration_passes
    set is_active = false, revoked_at = now(), revoked_reason = 'Superseded'
    where team_id = p_team_id and is_active = true;

  -- Issue new active registration pass
  insert into public.registration_passes (team_id, registration_id, pass_token, is_active)
  values (p_team_id, v_reg_id, p_pass_token, true);

  return query select v_reg_id, 'confirmed'::text;
end;
$$;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ==============================================================================
alter table public.events enable row level security;
alter table public.admins enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.email_verifications enable row level security;
alter table public.registration_passes enable row level security;
alter table public.email_logs enable row level security;
alter table public.audit_logs enable row level security;

-- Helper function to check if current auth user is an active admin
create or replace function public.is_active_admin()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.admins
    where id = auth.uid() and is_active = true
  );
$$;

-- Events: public can read non-sensitive event config; admins can update
drop policy if exists "events_public_read" on public.events;
create policy "events_public_read" on public.events
  for select using (true);

drop policy if exists "events_admin_all" on public.events;
create policy "events_admin_all" on public.events
  for all using (public.is_active_admin()) with check (public.is_active_admin());

-- Admins: only active admins can read/manage
drop policy if exists "admins_self_or_admin_read" on public.admins;
create policy "admins_self_or_admin_read" on public.admins
  for select using (id = auth.uid() or public.is_active_admin());

-- Teams, members, verifications, passes, logs: NO public access!
-- All public registration/verification goes through server-side API routes
-- using the service-role key with strict Zod validation and rate limiting.
drop policy if exists "teams_admin_all" on public.teams;
create policy "teams_admin_all" on public.teams
  for all using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "team_members_admin_all" on public.team_members;
create policy "team_members_admin_all" on public.team_members
  for all using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "email_verifications_admin_read" on public.email_verifications;
create policy "email_verifications_admin_read" on public.email_verifications
  for select using (public.is_active_admin());

drop policy if exists "registration_passes_admin_all" on public.registration_passes;
create policy "registration_passes_admin_all" on public.registration_passes
  for all using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "email_logs_admin_read" on public.email_logs;
create policy "email_logs_admin_read" on public.email_logs
  for select using (public.is_active_admin());

drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read" on public.audit_logs
  for select using (public.is_active_admin());

-- ==============================================================================
-- SEED DEFAULT EVENT (IGNITE 2027)
-- ==============================================================================
insert into public.events (
  slug,
  name,
  tagline,
  organization,
  description,
  event_date,
  registration_deadline,
  venue,
  contact_email,
  contact_phone,
  min_team_size,
  max_team_size,
  id_prefix,
  is_registration_open
) values (
  'ignite-2027',
  'IGNITE 2027 — CIE Startup Day',
  'Innovation starts here. Build the future.',
  'Centre for Innovation and Entrepreneurship',
  'The flagship annual entrepreneurship summit bringing together student innovators, aspiring entrepreneurs, mentors, and faculty for a full day of idea pitching, prototyping, collaboration, and showcasing innovative solutions.',
  '2027-01-19T09:00:00+05:30',
  '2027-01-17T23:59:59+05:30',
  'GPREC Auditorium',
  'cie@yourdomain.in',
  '+91 98765 43210',
  2,
  4,
  'IGN-2027',
  true
) on conflict (slug) do nothing;
