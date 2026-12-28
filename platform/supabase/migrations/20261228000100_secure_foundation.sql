-- VHire Phase 1: secure multi-tenant foundation
-- Supabase/PostgreSQL migration. Apply only to a dedicated development project first.
-- No candidate CVs or interview media are stored by this migration.
-- Writes to memberships, audit events and consent records must go through trusted
-- server-side APIs using a server-only service role, never a browser-held secret.

create extension if not exists pgcrypto;

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'),
  status text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'recruiter', 'hiring_manager', 'candidate')),
  status text not null default 'active' check (status in ('invited', 'active', 'suspended', 'removed')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

create index if not exists tenant_memberships_user_tenant_idx
  on public.tenant_memberships (user_id, tenant_id)
  where status = 'active';

-- Security-definer helper avoids recursive membership-table RLS checks.
create or replace function public.vhire_has_tenant_role(
  p_tenant_id uuid,
  p_roles text[] default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.tenant_memberships m
    join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and t.status = 'active'
      and (p_roles is null or m.role = any(p_roles))
  );
$$;

revoke all on function public.vhire_has_tenant_role(uuid, text[]) from public;
grant execute on function public.vhire_has_tenant_role(uuid, text[]) to authenticated;

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (length(trim(event_type)) between 1 and 120),
  subject_type text not null check (length(trim(subject_type)) between 1 and 80),
  subject_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_events_tenant_created_idx
  on public.audit_events (tenant_id, created_at desc);

create table if not exists public.candidate_consents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  candidate_user_id uuid not null references auth.users(id) on delete restrict,
  purpose text not null check (purpose in ('profile_processing', 'talent_passport_sharing', 'direct_client_submission', 'interview_recording', 'interview_transcription')),
  recipient_name text,
  recipient_reference text,
  status text not null check (status in ('granted', 'withdrawn', 'expired')),
  notice_version text not null,
  granted_at timestamptz,
  withdrawn_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (status = 'granted' and granted_at is not null and withdrawn_at is null)
    or (status = 'withdrawn' and withdrawn_at is not null)
    or status = 'expired'
  )
);

create index if not exists candidate_consents_candidate_idx
  on public.candidate_consents (tenant_id, candidate_user_id, purpose, created_at desc);

alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.audit_events enable row level security;
alter table public.candidate_consents enable row level security;

create policy tenants_select_member on public.tenants
  for select to authenticated
  using (public.vhire_has_tenant_role(id));

create policy memberships_select_member on public.tenant_memberships
  for select to authenticated
  using (public.vhire_has_tenant_role(tenant_id));

create policy audit_events_select_member on public.audit_events
  for select to authenticated
  using (public.vhire_has_tenant_role(tenant_id));

create policy candidate_consents_select on public.candidate_consents
  for select to authenticated
  using (
    candidate_user_id = auth.uid()
    or public.vhire_has_tenant_role(tenant_id, array['owner', 'admin'])
  );

-- No authenticated INSERT/UPDATE/DELETE policies are granted here. Trusted
-- server-side APIs perform writes after validating actor, tenant, role, consent
-- purpose, recipient, notice version and allowed state transitions.

grant select on public.tenants to authenticated;
grant select on public.tenant_memberships to authenticated;
grant select on public.audit_events to authenticated;
grant select on public.candidate_consents to authenticated;
