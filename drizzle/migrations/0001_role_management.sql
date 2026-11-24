create or replace function public.admin_list_users()
returns table (id uuid, full_name text, phone text, roles text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'Huna ruhusa'; end if;
  return query
    select p.id, p.full_name, p.phone,
      coalesce(array_agg(r.role order by r.role) filter (where r.role is not null), '{}')
    from public.profiles p left join public.user_roles r on r.user_id = p.id
    group by p.id, p.full_name, p.phone
    order by p.full_name;
end $$;

create or replace function public.admin_set_role(_user uuid, _role text, _grant boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'Huna ruhusa'; end if;
  if _role not in ('head_treasurer','assistant_treasurer','auditor','admin','super_admin') then
    raise exception 'Jukumu si sahihi';
  end if;
  if _role = 'super_admin' and not public.has_any_role(auth.uid(), array['super_admin']) then
    raise exception 'Super admin pekee anaweza kubadili jukumu hili';
  end if;
  if not _grant and _user = auth.uid() and _role in ('admin','super_admin') then
    raise exception 'Huwezi kujiondolea jukumu la admin';
  end if;
  if _grant then
    insert into public.user_roles(user_id, role) values (_user, _role) on conflict do nothing;
  else
    delete from public.user_roles where user_id = _user and role = _role;
  end if;
  insert into public.audit_logs(user_id, action, entity_type, entity_id, details)
  values (auth.uid(), case when _grant then 'grant_role' else 'revoke_role' end, 'user', _user::text, jsonb_build_object('role', _role));
end $$;

revoke execute on function public.admin_list_users() from public, anon;
revoke execute on function public.admin_set_role(uuid, text, boolean) from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_set_role(uuid, text, boolean) to authenticated;