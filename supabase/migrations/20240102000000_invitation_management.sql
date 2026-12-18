-- Elias Expenses - Invitation Management & User Deletion Migration
-- Run this in Supabase SQL Editor
-- This migration is idempotent and preserves existing data

-- ============================================
-- 1. ALLOW CLEAN USER DELETION
-- ============================================

-- Make created_by nullable on transactions and recipients so historical
-- records are preserved when a user's profile is removed.
-- Change from ON DELETE RESTRICT to ON DELETE SET NULL.

alter table public.transactions
  drop constraint if exists transactions_created_by_fkey;

alter table public.transactions
  alter column created_by drop not null;

alter table public.transactions
  add constraint transactions_created_by_fkey
    foreign key (created_by) references public.profiles(id)
    on delete set null;

alter table public.recipients
  drop constraint if exists recipients_created_by_fkey;

alter table public.recipients
  alter column created_by drop not null;

alter table public.recipients
  add constraint recipients_created_by_fkey
    foreign key (created_by) references public.profiles(id)
    on delete set null;

-- Change profiles FK from CASCADE to NO ACTION so deleting an auth user
-- does not automatically cascade-delete the profile (which would be blocked
-- by the transaction/recipient restrictions anyway). The delete-user Edge
-- Function handles profile and auth deletion in the correct order.

alter table public.profiles
  drop constraint if exists profiles_id_fkey;

alter table public.profiles
  add constraint profiles_id_fkey
    foreign key (id) references auth.users(id)
    on delete no action;

-- ============================================
-- 2. SOFT-DELETE TRACKING ON PROFILES
-- ============================================

alter table public.profiles
  add column if not exists deleted_at timestamptz;

create index if not exists idx_profiles_deleted_at on public.profiles (deleted_at);

-- ============================================
-- 3. GRANTS
-- ============================================

grant update on public.profiles to authenticated;
grant update on public.transactions to authenticated;
grant update on public.recipients to authenticated;
