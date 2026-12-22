-- =====================================================================
-- Envoice – Income & Expense Management
-- Supabase / PostgreSQL schema with Row Level Security
-- Run this once in the Supabase SQL editor (Dashboard → SQL → New query).
-- =====================================================================

-- gen_random_uuid() is built into PostgreSQL 13+, no extension needed.

-- ---------------------------------------------------------------------
-- Users (profile row mirrored from auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.users (
  id            uuid primary key references auth.users (id) on delete cascade,
  name          text not null default '',
  email         text not null,
  business_name text not null default 'My Business',
  created_at    timestamptz not null default now()
);

-- Create the profile row automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, name, email, business_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'business_name', ''), 'My Business')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Trigger-only function: nobody may call it through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  category_name  text not null check (length(trim(category_name)) > 0),
  category_type  text not null check (category_type in ('income', 'expense')),
  category_group text,
  icon           text not null default 'tag',
  color          text not null default '#64748b',
  is_default     boolean not null default false,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  unique (user_id, category_type, category_name)
);
create index if not exists categories_user_idx on public.categories (user_id);

-- ---------------------------------------------------------------------
-- Recurring expense rules (schedules – NOT actual payments)
-- ---------------------------------------------------------------------
create table if not exists public.recurring_expenses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users (id) on delete cascade,
  title        text not null,
  amount       numeric(14, 2) not null check (amount > 0),
  category_id  uuid references public.categories (id) on delete set null,
  payment_mode text not null default 'Bank Transfer',
  frequency    text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date   date not null,
  end_date     date,
  is_active    boolean not null default true,
  notes        text,
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index if not exists recurring_user_idx on public.recurring_expenses (user_id);

-- ---------------------------------------------------------------------
-- Transactions (actual money in / out)
-- ---------------------------------------------------------------------
create table if not exists public.transactions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users (id) on delete cascade,
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  title            text not null check (length(trim(title)) > 0),
  amount           numeric(14, 2) not null check (amount > 0),
  category_id      uuid references public.categories (id) on delete restrict,
  transaction_date date not null,
  payment_mode     text not null default 'Cash'
                   check (payment_mode in ('Cash','UPI','Bank Transfer','Credit Card','Debit Card','Cheque','Other')),
  notes            text,
  is_demo          boolean not null default false,
  recurring_id     uuid references public.recurring_expenses (id) on delete set null,
  recurring_date   date,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- one payment per scheduled occurrence: recurring entries can never be duplicated
  unique (recurring_id, recurring_date)
);
create index if not exists transactions_user_date_idx on public.transactions (user_id, transaction_date desc);
create index if not exists transactions_category_idx on public.transactions (category_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists transactions_touch on public.transactions;
create trigger transactions_touch
  before update on public.transactions
  for each row execute function public.touch_updated_at();

-- A transaction's category (and schedule) must belong to the same user; category type must match.
create or replace function public.check_transaction_category()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.categories c
    where c.id = new.category_id
      and c.user_id = new.user_id
      and c.category_type = new.transaction_type
  ) then
    raise exception 'Category does not match this transaction';
  end if;
  if new.recurring_id is not null and not exists (
    select 1 from public.recurring_expenses r
    where r.id = new.recurring_id and r.user_id = new.user_id
  ) then
    raise exception 'Recurring schedule does not belong to this user';
  end if;
  return new;
end;
$$;

drop trigger if exists transactions_category_check on public.transactions;
create trigger transactions_category_check
  before insert or update on public.transactions
  for each row execute function public.check_transaction_category();

-- A schedule's category must be one of the same user's expense categories.
create or replace function public.check_recurring_category()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.categories c
    where c.id = new.category_id and c.user_id = new.user_id and c.category_type = 'expense'
  ) then
    raise exception 'Category does not match this schedule';
  end if;
  return new;
end;
$$;

drop trigger if exists recurring_category_check on public.recurring_expenses;
create trigger recurring_category_check
  before insert or update on public.recurring_expenses
  for each row execute function public.check_recurring_category();

-- ---------------------------------------------------------------------
-- Safe category delete: move transactions & schedules, then delete.
-- ---------------------------------------------------------------------
create or replace function public.delete_category_with_reassign(p_category uuid, p_target uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_target is not null then
    update public.transactions set category_id = p_target
      where category_id = p_category and user_id = (select auth.uid());
    update public.recurring_expenses set category_id = p_target
      where category_id = p_category and user_id = (select auth.uid());
  end if;
  delete from public.categories where id = p_category and user_id = (select auth.uid());
end;
$$;

revoke execute on function public.delete_category_with_reassign(uuid, uuid) from public, anon;
grant execute on function public.delete_category_with_reassign(uuid, uuid) to authenticated;

-- Indexes for foreign keys used by joins / cascades
create index if not exists transactions_recurring_idx on public.transactions (recurring_id);
create index if not exists recurring_category_idx on public.recurring_expenses (category_id);

-- ---------------------------------------------------------------------
-- Row Level Security: every user only sees their own data.
-- ---------------------------------------------------------------------
alter table public.users              enable row level security;
alter table public.categories         enable row level security;
alter table public.transactions       enable row level security;
alter table public.recurring_expenses enable row level security;

drop policy if exists "users: own row" on public.users;
create policy "users: own row" on public.users
  for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "categories: own rows" on public.categories;
create policy "categories: own rows" on public.categories
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "transactions: own rows" on public.transactions;
create policy "transactions: own rows" on public.transactions
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "recurring: own rows" on public.recurring_expenses;
create policy "recurring: own rows" on public.recurring_expenses
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
