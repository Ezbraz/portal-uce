create function public.read_project_team(target_project_id uuid)
returns table (profile_id uuid, display_name text, role public.account_role, approved boolean, can_edit boolean)
language sql stable security definer set search_path = ''
as $$
  select f.id as profile_id, f.display_name, f.role, f.status = 'approved' as approved, false as can_edit
  from public.projects p join public.profiles f on f.id = p.responsible_professor_id
  where p.id = target_project_id and uce_private.can_read_project(p.id)
  union all
  select f.id, f.display_name, f.role, f.status = 'approved', m.can_edit
  from public.project_members m join public.profiles f on f.id = m.profile_id
  where m.project_id = target_project_id and uce_private.can_read_project(m.project_id)
  order by role desc, display_name, profile_id;
$$;

create function public.save_academic_term(term_code text, term_start date, term_end date, target_term_id uuid default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare saved_id uuid;
begin
  if not uce_private.is_admin() then
    raise exception 'Approved administrator required' using errcode = '42501';
  end if;
  if target_term_id is null then
    insert into public.academic_terms(code, starts_on, ends_on)
    values (btrim(term_code), term_start, term_end) returning id into saved_id;
  else
    update public.academic_terms set code = btrim(term_code), starts_on = term_start, ends_on = term_end
    where id = target_term_id returning id into saved_id;
    if not found then raise exception 'Academic term not found' using errcode = 'P0002'; end if;
  end if;
  return saved_id;
end;
$$;

-- Save both parts of the draft, optionally submit it, and reject stale edits.
create function public.save_project_work(
  target_project_id uuid, target_version_id uuid, expected_updated_at timestamptz,
  new_title text, new_description text, new_objectives text,
  new_methodology text, new_results text, new_target_audience text, new_activities text,
  new_partners text, new_project_stage text,
  new_starts_on date default null, new_ends_on date default null, submit_for_review boolean default false
)
returns timestamptz language plpgsql security definer set search_path = ''
as $$
declare saved_at timestamptz;
begin
  perform uce_private.lock_editable_version(target_project_id, target_version_id);
  if not exists (select 1 from public.project_versions where id = target_version_id and updated_at = expected_updated_at) then
    raise exception 'Working version has changed' using errcode = '40001';
  end if;
  perform public.save_project_version(target_project_id, target_version_id, new_title, new_description,
    new_objectives, new_methodology, new_results);
  perform public.save_project_details(target_project_id, target_version_id, new_target_audience, new_activities,
    new_partners, new_project_stage, new_starts_on, new_ends_on);
  if submit_for_review then
    perform public.submit_project_version(target_project_id, target_version_id);
  end if;
  select updated_at into strict saved_at from public.project_versions where id = target_version_id;
  return saved_at;
end;
$$;

revoke all on function public.read_project_team(uuid), public.save_academic_term(text, date, date, uuid),
  public.save_project_work(uuid, uuid, timestamptz, text, text, text, text, text, text, text, text, text, date, date, boolean)
from public, anon, authenticated, service_role;
grant execute on function public.read_project_team(uuid), public.save_academic_term(text, date, date, uuid),
  public.save_project_work(uuid, uuid, timestamptz, text, text, text, text, text, text, text, text, text, date, date, boolean)
to authenticated;
