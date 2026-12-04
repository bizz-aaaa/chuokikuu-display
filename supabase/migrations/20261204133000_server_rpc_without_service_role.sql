-- Server functions (Vercel or Lovable) reach private data through these SECURITY DEFINER
-- functions with the publishable key plus a server key derived from the NextSMS token,
-- so no SUPABASE_SERVICE_ROLE_KEY is needed anywhere.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.app_server_keys (
  id int primary key default 1 check (id = 1),
  key_hash text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_server_keys enable row level security;
grant all on public.app_server_keys to service_role;

alter table public.otp_codes add column if not exists claimed_at timestamptz;
alter table public.otp_codes add column if not exists used_by uuid;

create or replace function public.srv_check_key(_key text)
returns void language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if _key is null or not exists (
    select 1 from public.app_server_keys where key_hash = encode(extensions.digest(_key, 'sha256'), 'hex')
  ) then raise exception 'server key invalid'; end if;
end $$;

create or replace function public.srv_otp_issue(_key text, _phone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _otp text; _id uuid;
begin
  perform public.srv_check_key(_key);
  if (select count(*) from public.otp_codes where phone = _phone and created_at > now() - interval '5 minutes') >= 5 then
    return jsonb_build_object('ok', false, 'error', 'Too many OTP requests. Try again in 5 minutes.');
  end if;
  _otp := lpad((100000 + floor(random() * 900000))::int::text, 6, '0');
  insert into public.otp_codes(phone, otp, verified) values (_phone, _otp, false) returning id into _id;
  return jsonb_build_object('ok', true, 'id', _id, 'otp', _otp);
end $$;

create or replace function public.srv_otp_void(_key text, _id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.srv_check_key(_key);
  update public.otp_codes set verified = true where id = _id and claimed_at is null;
end $$;

create or replace function public.srv_otp_check(_key text, _phone text, _otp text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform public.srv_check_key(_key);
  return exists (select 1 from public.otp_codes where phone = _phone and otp = _otp
    and verified = false and expires_at >= now());
end $$;

-- Atomically claims a code; the signup trigger then activates only a profile backed by a claim.
create or replace function public.srv_otp_claim(_key text, _phone text, _otp text)
returns uuid language plpgsql security definer set search_path = public as $$
declare _id uuid;
begin
  perform public.srv_check_key(_key);
  update public.otp_codes set verified = true, claimed_at = now()
  where id = (select id from public.otp_codes where phone = _phone and otp = _otp
    and verified = false and expires_at >= now() order by created_at desc limit 1 for update skip locked)
  returning id into _id;
  return _id;
end $$;

create or replace function public.srv_otp_release(_key text, _id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.srv_check_key(_key);
  update public.otp_codes set verified = false, claimed_at = null where id = _id and used_by is null;
end $$;

-- New auth users become active only when a fresh OTP claim exists for their phone.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare _phone text := split_part(coalesce(new.email, ''), '@', 1); _code uuid;
begin
  if new.email like '%@phone.chuokikuu.invalid' then
    update public.otp_codes set used_by = new.id
    where id = (select id from public.otp_codes where phone = _phone and claimed_at > now() - interval '15 minutes'
      and used_by is null order by claimed_at desc limit 1)
    returning id into _code;
  end if;
  insert into public.profiles (id, user_id, full_name, phone, member_status, active)
  values (new.id, new.id, coalesce(new.raw_user_meta_data->>'full_name', ''),
    case when _code is not null then _phone end,
    case when new.raw_user_meta_data->>'member_status' = 'student' then 'student' else 'member' end,
    _code is not null)
  on conflict (id) do nothing;
  return new;
end $$;

create or replace function public.srv_lookup_member_name(_key text, _phone text)
returns text language plpgsql security definer set search_path = public as $$
begin
  perform public.srv_check_key(_key);
  return (select full_name from public.members where phone_number = _phone limit 1);
end $$;

create or replace function public.srv_online_offering(_key text, _phone text, _full_name text, _network text, _items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _m uuid; _tx uuid; _t public.transactions;
begin
  perform public.srv_check_key(_key);
  select id into _m from public.members where phone_number = _phone limit 1;
  if _m is null then
    insert into public.members(full_name, phone_number) values (_full_name, _phone) returning id into _m;
  end if;
  _tx := public.record_offering(_m, current_date, 'Online Portal', _items, 'Mtandao: ' || _network);
  select * into _t from public.transactions where id = _tx;
  return jsonb_build_object('id', _tx, 'receipt', _t.receipt_number, 'total', _t.total_amount, 'date', _t.transaction_date);
end $$;

create or replace function public.srv_receipt_data(_key text, _tx uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.srv_check_key(_key);
  return (select jsonb_build_object('receipt_number', t.receipt_number, 'total_amount', t.total_amount,
      'transaction_date', t.transaction_date, 'full_name', m.full_name, 'phone_number', m.phone_number,
      'items', coalesce((select jsonb_agg(jsonb_build_object('code', c.code, 'amount', i.amount))
        from public.transaction_items i join public.offering_categories c on c.id = i.category_id
        where i.transaction_id = t.id), '[]'::jsonb))
    from public.transactions t join public.members m on m.id = t.member_id where t.id = _tx);
end $$;

create or replace function public.srv_set_sms_status(_key text, _tx uuid, _status text, _response text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.srv_check_key(_key);
  update public.transactions set sms_status = _status, sms_response = _response where id = _tx;
end $$;

do $$ declare f text; begin
  foreach f in array array[
    'srv_otp_issue(text,text)','srv_otp_void(text,uuid)','srv_otp_check(text,text,text)',
    'srv_otp_claim(text,text,text)','srv_otp_release(text,uuid)','srv_lookup_member_name(text,text)',
    'srv_online_offering(text,text,text,text,jsonb)','srv_receipt_data(text,uuid)','srv_set_sms_status(text,uuid,text,text)']
  loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated, service_role', f);
  end loop;
  revoke all on function public.srv_check_key(text) from public, anon, authenticated;
end $$;
