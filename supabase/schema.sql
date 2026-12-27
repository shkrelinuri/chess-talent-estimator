create table if not exists public.unlocked_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  unlocked boolean not null default false,
  license_key text,
  unlocked_at timestamptz
);

-- One license key unlocks one account.
create unique index if not exists unlocked_users_license_key_idx
  on public.unlocked_users (license_key);

alter table public.unlocked_users enable row level security;

drop policy if exists "Users can read their own unlock" on public.unlocked_users;
create policy "Users can read their own unlock"
  on public.unlocked_users for select
  using (auth.uid() = user_id);

-- Only the server writes unlocks, after it checks the license.
-- These lines also remove the write access that older versions gave to users.
drop policy if exists "Users can insert their own unlock" on public.unlocked_users;
drop policy if exists "Users can update their own unlock" on public.unlocked_users;
drop policy if exists "Users can delete their own unlock" on public.unlocked_users;
revoke all on public.unlocked_users from anon, authenticated;
grant select on public.unlocked_users to authenticated;
grant select, insert, update, delete on public.unlocked_users to service_role;
