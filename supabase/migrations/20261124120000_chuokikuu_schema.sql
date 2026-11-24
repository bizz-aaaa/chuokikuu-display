-- ===== Core: profiles, roles =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role text default 'member',
  member_status text not null default 'member',
  group_id uuid,
  level text,
  annual_goal numeric default 0,
  total_contributed numeric default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create table public.rbac_user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, role_key)
);
grant select on public.rbac_user_roles to authenticated;
grant all on public.rbac_user_roles to service_role;
alter table public.rbac_user_roles enable row level security;

create or replace function public.has_any_role(_user_id uuid, _roles text[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = any(_roles))
      or exists (select 1 from public.rbac_user_roles where user_id = _user_id and role_key = any(_roles))
$$;
create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_any_role(_user_id, array['admin','super_admin'])
$$;

create policy "own profile read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_any_role(auth.uid(), array['admin','super_admin','head_treasurer','assistant_treasurer','auditor']));
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "own roles read" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
create policy "own rbac read" on public.rbac_user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    new.role := old.role; new.active := old.active; new.member_status := old.member_status;
    new.id := old.id; new.user_id := old.user_id; new.total_contributed := old.total_contributed;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_columns();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, user_id, full_name)
  values (new.id, new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== OTP (service-only) =====
create table public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  otp text not null,
  verified boolean not null default false,
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  created_at timestamptz not null default now()
);
create index otp_codes_phone_idx on public.otp_codes(phone, created_at desc);
grant all on public.otp_codes to service_role;
alter table public.otp_codes enable row level security;

-- ===== Audit =====
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "staff read audit" on public.audit_logs for select to authenticated
  using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','auditor','super_admin','admin']));

-- ===== Treasury (Mhazini / RM) =====
create table public.members (
  id uuid primary key default gen_random_uuid(),
  member_code text not null unique default ('M' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  full_name text not null,
  phone_number text not null unique,
  zone_or_group text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.members to authenticated;
grant all on public.members to service_role;
alter table public.members enable row level security;
create policy "staff read members" on public.members for select to authenticated
  using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','auditor','super_admin','admin']));
create policy "writers insert members" on public.members for insert to authenticated
  with check (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','super_admin','admin']));
create policy "writers update members" on public.members for update to authenticated
  using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','super_admin','admin']));

create table public.offering_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  description text,
  local_church_share numeric not null check (local_church_share between 0 and 100),
  conference_share numeric not null check (conference_share between 0 and 100),
  is_active boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now()
);
grant select on public.offering_categories to anon;
grant select, insert, update on public.offering_categories to authenticated;
grant all on public.offering_categories to service_role;
alter table public.offering_categories enable row level security;
create policy "anyone reads categories" on public.offering_categories for select to anon, authenticated using (true);
create policy "head manages categories" on public.offering_categories for insert to authenticated
  with check (public.has_any_role(auth.uid(), array['head_treasurer','super_admin']));
create policy "head updates categories" on public.offering_categories for update to authenticated
  using (public.has_any_role(auth.uid(), array['head_treasurer','super_admin']));

create table public.receipt_counters (
  year int primary key,
  last_value int not null default 0
);
grant all on public.receipt_counters to service_role;
alter table public.receipt_counters enable row level security;

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id),
  receipt_number text not null unique,
  total_amount numeric not null,
  payment_method text not null,
  transaction_date date not null default current_date,
  status text not null default 'completed',
  void_reason text,
  notes text,
  recorded_by uuid,
  sms_status text not null default 'pending',
  sms_response text,
  created_at timestamptz not null default now()
);
create index transactions_date_idx on public.transactions(transaction_date);
grant select on public.transactions to authenticated;
grant all on public.transactions to service_role;
alter table public.transactions enable row level security;
create policy "staff read tx" on public.transactions for select to authenticated
  using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','auditor','super_admin','admin']));

create table public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  category_id uuid not null references public.offering_categories(id),
  amount numeric not null,
  local_church_amount numeric not null,
  conference_amount numeric not null
);
grant select on public.transaction_items to authenticated;
grant all on public.transaction_items to service_role;
alter table public.transaction_items enable row level security;
create policy "staff read items" on public.transaction_items for select to authenticated
  using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','auditor','super_admin','admin']));

create or replace function public.record_offering(_member_id uuid, _date date, _method text, _items jsonb, _notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare _tx uuid; _yr int := extract(year from coalesce(_date, current_date)); _n int; _total numeric := 0;
        _it jsonb; _cat public.offering_categories; _amt numeric; _local numeric;
begin
  if auth.uid() is not null and not public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','super_admin','admin']) then
    raise exception 'Huna ruhusa';
  end if;
  if jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 then raise exception 'Hakuna matoleo'; end if;
  select coalesce(sum((x->>'amount')::numeric),0) into _total from jsonb_array_elements(_items) x;
  if _total <= 0 then raise exception 'Kiasi si sahihi'; end if;
  insert into public.receipt_counters(year, last_value) values (_yr, 1)
    on conflict (year) do update set last_value = receipt_counters.last_value + 1
    returning last_value into _n;
  insert into public.transactions(member_id, receipt_number, total_amount, payment_method, transaction_date, notes, recorded_by)
  values (_member_id, 'RC-' || _yr || '-' || lpad(_n::text, 6, '0'), _total, _method, coalesce(_date, current_date), _notes, auth.uid())
  returning id into _tx;
  for _it in select * from jsonb_array_elements(_items) loop
    _amt := (_it->>'amount')::numeric;
    continue when _amt is null or _amt <= 0;
    select * into _cat from public.offering_categories where id = (_it->>'category_id')::uuid;
    if not found then raise exception 'Kundi la sadaka halipo'; end if;
    _local := round(_amt * _cat.local_church_share) / 100;
    insert into public.transaction_items(transaction_id, category_id, amount, local_church_amount, conference_amount)
    values (_tx, _cat.id, _amt, _local, _amt - _local);
  end loop;
  insert into public.audit_logs(user_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'record_offering', 'transaction', _tx::text, jsonb_build_object('total', _total, 'method', _method));
  return _tx;
end $$;

create or replace function public.request_void(_tx uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','super_admin','admin']) then raise exception 'Huna ruhusa'; end if;
  update public.transactions set status = 'void_requested', void_reason = _reason where id = _tx and status = 'completed';
  insert into public.audit_logs(user_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'request_void', 'transaction', _tx::text, jsonb_build_object('reason', _reason));
end $$;

create or replace function public.decide_void(_tx uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_any_role(auth.uid(), array['head_treasurer','super_admin']) then raise exception 'Huna ruhusa'; end if;
  update public.transactions set status = case when _approve then 'voided' else 'completed' end
  where id = _tx and status = 'void_requested';
  insert into public.audit_logs(user_id, action, entity_type, entity_id, details)
  values (auth.uid(), case when _approve then 'void_approved' else 'void_rejected' end, 'transaction', _tx::text, null);
end $$;

revoke execute on function public.record_offering(uuid, date, text, jsonb, text) from public, anon;
grant execute on function public.record_offering(uuid, date, text, jsonb, text) to authenticated, service_role;
revoke execute on function public.request_void(uuid, text) from public, anon;
revoke execute on function public.decide_void(uuid, boolean) from public, anon;
grant execute on function public.request_void(uuid, text) to authenticated;
grant execute on function public.decide_void(uuid, boolean) to authenticated;

insert into public.offering_categories (name, code, description, local_church_share, conference_share) values
  ('Zaka', 'ZAKA', 'Fungu la kumi', 0, 100),
  ('Sadaka ya Kanisa', 'SADAKA', 'Sadaka ya kawaida', 60, 40),
  ('Ujenzi', 'UJENZI', 'Mfuko wa ujenzi', 100, 0);

-- ===== Member dashboard =====
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  leader_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.groups to anon;
grant select, insert, update, delete on public.groups to authenticated;
grant all on public.groups to service_role;
alter table public.groups enable row level security;
create policy "read groups" on public.groups for select to anon, authenticated using (true);
create policy "admin manage groups" on public.groups for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  target_amount numeric not null default 0,
  collected_amount numeric not null default 0,
  owner_id uuid,
  status text not null default 'ongoing',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.projects to anon;
grant select, insert, update, delete on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;
create policy "read projects" on public.projects for select to anon, authenticated using (true);
create policy "owner insert projects" on public.projects for insert to authenticated with check (owner_id = auth.uid());
create policy "owner/admin update projects" on public.projects for update to authenticated
  using (owner_id = auth.uid() or public.is_admin(auth.uid()));
create policy "owner/admin delete projects" on public.projects for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin(auth.uid()));

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  project_id uuid references public.projects(id) on delete set null,
  amount numeric not null,
  method text,
  reference text,
  status text not null default 'completed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert on public.contributions to authenticated;
grant all on public.contributions to service_role;
alter table public.contributions enable row level security;
create policy "own contributions" on public.contributions for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
create policy "insert own contributions" on public.contributions for insert to authenticated with check (user_id = auth.uid());

create table public.pledges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  pledge_amount numeric not null default 0,
  year int not null,
  created_at timestamptz not null default now(),
  unique (user_id, year)
);
grant select, insert, update on public.pledges to authenticated;
grant all on public.pledges to service_role;
alter table public.pledges enable row level security;
create policy "own pledges read" on public.pledges for select to authenticated using (user_id = auth.uid() or public.is_admin(auth.uid()));
create policy "own pledges insert" on public.pledges for insert to authenticated with check (user_id = auth.uid());
create policy "own pledges update" on public.pledges for update to authenticated using (user_id = auth.uid());

create table public.church_settings (
  id uuid primary key default gen_random_uuid(),
  year int not null unique,
  annual_goal numeric not null default 0,
  best_group_id uuid,
  best_group_name text,
  best_group_percentage numeric,
  created_at timestamptz not null default now()
);
grant select on public.church_settings to anon;
grant select, insert, update on public.church_settings to authenticated;
grant all on public.church_settings to service_role;
alter table public.church_settings enable row level security;
create policy "read settings" on public.church_settings for select to anon, authenticated using (true);
create policy "admin insert settings" on public.church_settings for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "admin update settings" on public.church_settings for update to authenticated using (public.is_admin(auth.uid()));

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  icon text,
  created_at timestamptz not null default now()
);
grant select on public.badges to authenticated;
grant all on public.badges to service_role;
alter table public.badges enable row level security;
create policy "read badges" on public.badges for select to authenticated using (true);

create table public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  badge_id uuid not null references public.badges(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, badge_id)
);
grant select on public.user_badges to authenticated;
grant all on public.user_badges to service_role;
alter table public.user_badges enable row level security;
create policy "own badges" on public.user_badges for select to authenticated using (user_id = auth.uid());

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  message text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "own notifications read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "own notifications update" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.get_public_dashboard()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'total_collected', coalesce((select sum(amount) from public.contributions where status = 'completed'), 0),
    'active_members', (select count(*) from public.profiles where active),
    'best_group', (select json_build_object('name', g.name, 'total', t.total, 'members', t.members)
       from (select p.group_id, coalesce(sum(c.amount),0) total, count(distinct p.id) members
             from public.profiles p left join public.contributions c on c.user_id = p.id and c.status = 'completed'
             where p.group_id is not null group by p.group_id order by 2 desc limit 1) t
       join public.groups g on g.id = t.group_id),
    'groups_leaderboard', (select json_agg(row_to_json(x)) from (
       select g.id, g.name, coalesce(sum(c.amount),0) total, count(distinct p.id) member_count
       from public.groups g left join public.profiles p on p.group_id = g.id
       left join public.contributions c on c.user_id = p.id and c.status = 'completed'
       group by g.id, g.name order by 3 desc) x),
    'current_project', (select row_to_json(pr) from (select id, name, description, target_amount, collected_amount, status
       from public.projects where status = 'ongoing' order by created_at desc limit 1) pr)
  )
$$;
grant execute on function public.get_public_dashboard() to anon, authenticated;