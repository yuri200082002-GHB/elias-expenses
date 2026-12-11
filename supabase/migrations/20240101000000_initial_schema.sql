-- Elias Expenses Database Schema and RLS Policies
-- Run this in Supabase SQL Editor
-- This migration is idempotent and preserves existing data

-- ============================================
-- 1. EXTENSIONS
-- ============================================
create extension if not exists "uuid-ossp";

-- ============================================
-- 2. TABLES
-- ============================================

-- Profiles table (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'viewer' check (role in ('admin', 'viewer')),
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Recipients table
create table if not exists public.recipients (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Transactions table
create table if not exists public.transactions (
  id uuid primary key default uuid_generate_v4(),
  type text not null check (type in ('incoming', 'outgoing')),
  amount_cents integer not null check (amount_cents > 0),
  date date not null,
  sender_name text,
  recipient_id uuid references public.recipients(id) on delete set null,
  notes text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Settings table (single row, id=1)
create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  currency_code text not null default 'USD',
  currency_symbol text not null default '$',
  updated_at timestamptz not null default now()
);

-- Insert default settings if not exists
insert into public.settings (id, currency_code, currency_symbol)
values (1, 'USD', '$')
on conflict (id) do nothing;

-- ============================================
-- 3. HELPER FUNCTIONS
-- ============================================

-- Function to check if current user is an approved admin
-- SECURITY DEFINER avoids infinite recursion in RLS policies
create or replace function public.is_approved_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and approval_status = 'approved'
  );
$$;

-- Function to check if current user is approved (admin or viewer)
create or replace function public.is_approved_user()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and approval_status = 'approved'
  );
$$;

-- Function to get current user's profile
create or replace function public.get_my_profile()
returns public.profiles
language sql
security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid();
$$;

-- ============================================
-- 4. TRIGGERS
-- ============================================

-- Trigger function: create profile on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, approval_status)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    'viewer',
    'pending'
  );
  return new;
end;
$$;

-- Drop existing trigger if exists, then create
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Trigger function: update updated_at timestamp
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Apply updated_at triggers
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.handle_updated_at();

drop trigger if exists recipients_updated_at on public.recipients;
create trigger recipients_updated_at
  before update on public.recipients
  for each row execute procedure public.handle_updated_at();

drop trigger if exists transactions_updated_at on public.transactions;
create trigger transactions_updated_at
  before update on public.transactions
  for each row execute procedure public.handle_updated_at();

drop trigger if exists settings_updated_at on public.settings;
create trigger settings_updated_at
  before update on public.settings
  for each row execute procedure public.handle_updated_at();

-- ============================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.recipients enable row level security;
alter table public.transactions enable row level security;
alter table public.settings enable row level security;

-- ============================================
-- 6. RLS POLICIES
-- ============================================

-- --------------------------------------------
-- PROFILES POLICIES
-- --------------------------------------------

-- Users can read their own profile
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- Approved admins can read all profiles
drop policy if exists "Admins can read all profiles" on public.profiles;
create policy "Admins can read all profiles"
  on public.profiles for select
  using (public.is_approved_admin());

-- Approved admins can update approval_status and role
drop policy if exists "Admins can update user approval and role" on public.profiles;
create policy "Admins can update user approval and role"
  on public.profiles for update
  using (public.is_approved_admin())
  with check (public.is_approved_admin());

-- Users can update their own approval_status (for invite acceptance)
-- Role changes are still restricted to admins only
drop policy if exists "Users can update own approval status" on public.profiles;
create policy "Users can update own approval status"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    AND approval_status = 'pending'
    AND role = 'viewer'
  );

-- --------------------------------------------
-- RECIPIENTS POLICIES
-- --------------------------------------------

-- Approved users can read all recipients
drop policy if exists "Approved users can read recipients" on public.recipients;
create policy "Approved users can read recipients"
  on public.recipients for select
  using (public.is_approved_user());

-- Approved admins can insert recipients
drop policy if exists "Admins can insert recipients" on public.recipients;
create policy "Admins can insert recipients"
  on public.recipients for insert
  with check (public.is_approved_admin());

-- Approved admins can update recipients
drop policy if exists "Admins can update recipients" on public.recipients;
create policy "Admins can update recipients"
  on public.recipients for update
  using (public.is_approved_admin())
  with check (public.is_approved_admin());

-- Approved admins can delete recipients
drop policy if exists "Admins can delete recipients" on public.recipients;
create policy "Admins can delete recipients"
  on public.recipients for delete
  using (public.is_approved_admin());

-- --------------------------------------------
-- TRANSACTIONS POLICIES
-- --------------------------------------------

-- Approved users can read all transactions
drop policy if exists "Approved users can read transactions" on public.transactions;
create policy "Approved users can read transactions"
  on public.transactions for select
  using (public.is_approved_user());

-- Approved admins can insert transactions
drop policy if exists "Admins can insert transactions" on public.transactions;
create policy "Admins can insert transactions"
  on public.transactions for insert
  with check (public.is_approved_admin());

-- Approved admins can update transactions
drop policy if exists "Admins can update transactions" on public.transactions;
create policy "Admins can update transactions"
  on public.transactions for update
  using (public.is_approved_admin())
  with check (public.is_approved_admin());

-- Approved admins can delete transactions
drop policy if exists "Admins can delete transactions" on public.transactions;
create policy "Admins can delete transactions"
  on public.transactions for delete
  using (public.is_approved_admin());

-- --------------------------------------------
-- SETTINGS POLICIES
-- --------------------------------------------

-- Approved users can read settings
drop policy if exists "Approved users can read settings" on public.settings;
create policy "Approved users can read settings"
  on public.settings for select
  using (public.is_approved_user());

-- Approved admins can update settings
drop policy if exists "Admins can update settings" on public.settings;
create policy "Admins can update settings"
  on public.settings for update
  using (public.is_approved_admin())
  with check (public.is_approved_admin());

-- ============================================
-- 8. FUNCTION: activate_pending_profile
-- Used by invite acceptance flow to activate a pending profile
-- Safe to retry: only updates if profile is still pending
-- ============================================

create or replace function public.activate_pending_profile()
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
begin
  select * into v_profile
  from public.profiles
  where id = auth.uid()
    and approval_status = 'pending'
  for update of v_profile
  if not found then
    return v_profile; -- Already activated or not pending
  end if;

  update public.profiles
  set approval_status = 'approved',
      updated_at = now()
  where id = v_profile.id
    and approval_status = 'pending';

  return v_profile;
end;
$$;

-- Grant execute to authenticated users
grant execute on function public.activate_pending_profile() to authenticated;

-- ============================================
-- 9. INDEXES
-- ============================================

create index if not exists idx_transactions_date on public.transactions (date desc);
create index if not exists idx_transactions_type on public.transactions (type);
create index if not exists idx_transactions_recipient on public.transactions (recipient_id);
create index if not exists idx_transactions_created_by on public.transactions (created_by);
create index if not exists idx_recipients_name on public.recipients (name);
create index if not exists idx_profiles_approval on public.profiles (approval_status);
create index if not exists idx_profiles_role on public.profiles (role);

-- ============================================
-- 8. GRANTS
-- ============================================

-- Grant usage on schema to authenticated users
grant usage on schema public to authenticated;

-- Grant select on all tables to authenticated (RLS will filter)
grant select on public.profiles to authenticated;
grant select on public.recipients to authenticated;
grant select on public.transactions to authenticated;
grant select on public.settings to authenticated;

-- Grant insert/update/delete to authenticated (RLS will filter)
grant insert, update, delete on public.recipients to authenticated;
grant insert, update, delete on public.transactions to authenticated;
grant update on public.settings to authenticated;
grant update on public.profiles to authenticated;