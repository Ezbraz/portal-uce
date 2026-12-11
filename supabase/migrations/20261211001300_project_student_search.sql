-- Keep the professor reference view and remove its global student directory.
create or replace view public.project_people with (security_barrier = true, security_invoker = false) as
select id, display_name, role from public.profiles
where status = 'approved' and role = 'professor'
  and (select uce_private.active_role()) is not null;

create function public.search_project_students(target_project_id uuid, search_name text)
returns table (profile_id uuid, display_name text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  term text := btrim(search_name);
begin
  if not uce_private.can_review(target_project_id) or not exists (
    select 1 from public.projects p where p.id = target_project_id
    and not exists (select 1 from public.project_versions v
      where v.id = p.working_version_id and v.status = 'in_review')
  ) then
    raise exception 'Project team management permission required' using errcode = '42501';
  end if;
  if term is null or char_length(term) not between 3 and 100 then
    return;
  end if;
  return query
    select p.id, p.display_name
    from public.profiles p
    where p.role = 'student' and p.status = 'approved'
      and starts_with(lower(p.display_name), lower(term))
      and not exists (select 1 from public.project_members m
        where m.project_id = target_project_id and m.profile_id = p.id)
    order by lower(p.display_name), p.id
    limit 12;
end;
$$;

revoke all on function public.search_project_students(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.search_project_students(uuid, text) to authenticated;
