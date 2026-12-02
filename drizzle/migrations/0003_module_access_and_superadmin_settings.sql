create or replace function public.is_resource_manager(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_any_role(_user_id, array['rm_manager','super_admin'])
$$;
revoke execute on function public.is_resource_manager(uuid) from public, anon;
grant execute on function public.is_resource_manager(uuid) to authenticated, service_role;

create or replace function public.admin_list_users()
returns table (id uuid, full_name text, phone text, roles text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_any_role(auth.uid(), array['super_admin']) then raise exception 'Superadmin access required'; end if;
  return query
    select p.id, p.full_name, p.phone,
      coalesce(array_agg(r.role order by r.role) filter (where r.role is not null), '{}')
    from public.profiles p left join public.user_roles r on r.user_id = p.id
    group by p.id, p.full_name, p.phone order by p.full_name;
end $$;

create or replace function public.admin_set_role(_user uuid, _role text, _grant boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_any_role(auth.uid(), array['super_admin']) then raise exception 'Only superadmin can assign module roles'; end if;
  if _role is null or _role not in ('head_treasurer','assistant_treasurer','auditor','rm_manager','admin','super_admin') then raise exception 'Invalid role'; end if;
  if _grant is null then raise exception 'Grant decision required'; end if;
  if not exists (select 1 from public.profiles where id = _user) then raise exception 'User must sign up first'; end if;
  if not _grant and _user = auth.uid() and _role = 'super_admin' then raise exception 'You cannot remove your own superadmin access'; end if;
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

alter policy "admin insert settings" on public.church_settings with check (public.is_resource_manager(auth.uid()));
alter policy "admin update settings" on public.church_settings using (public.is_resource_manager(auth.uid())) with check (public.is_resource_manager(auth.uid()));
alter policy "own contributions" on public.contributions using (user_id = auth.uid() or public.is_resource_manager(auth.uid()));
alter policy "own pledges read" on public.pledges using (user_id = auth.uid() or public.is_resource_manager(auth.uid()));
alter policy "own profile read" on public.profiles using (id = auth.uid() or public.has_any_role(auth.uid(), array['rm_manager','super_admin','head_treasurer','assistant_treasurer','auditor']));
alter policy "owner insert projects" on public.projects with check (owner_id = auth.uid() and public.is_resource_manager(auth.uid()));
alter policy "owner/admin update projects" on public.projects using (public.is_resource_manager(auth.uid())) with check (public.is_resource_manager(auth.uid()));
alter policy "owner/admin delete projects" on public.projects using (public.is_resource_manager(auth.uid()));
alter policy "admin manage groups" on public.groups using (public.is_resource_manager(auth.uid())) with check (public.is_resource_manager(auth.uid()));

alter policy "staff read audit" on public.audit_logs using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','auditor','super_admin']));
alter policy "staff read members" on public.members using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','auditor','super_admin']));
alter policy "writers insert members" on public.members with check (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','super_admin']));
alter policy "writers update members" on public.members using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','super_admin'])) with check (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','super_admin']));
alter policy "staff read tx" on public.transactions using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','auditor','super_admin']));
alter policy "staff read items" on public.transaction_items using (public.has_any_role(auth.uid(), array['head_treasurer','assistant_treasurer','auditor','super_admin']));

-- Preserve the offering logic and service-only public giving flow, removing legacy Admin access.
do $$
declare _definition text;
begin
  select pg_get_functiondef('public.record_offering(uuid,date,text,jsonb,text)'::regprocedure) into _definition;
  execute replace(_definition, '''super_admin'',''admin''', '''super_admin''');
  select pg_get_functiondef('public.request_void(uuid,text)'::regprocedure) into _definition;
  execute replace(_definition, '''super_admin'',''admin''', '''super_admin''');
end $$;
