create function public.set_account_access(
  target_profile_id uuid, new_role public.account_role, new_status public.account_status
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  previous_role public.account_role;
begin
  if not uce_private.is_admin() or target_profile_id = auth.uid() then
    raise exception 'Account changes require another approved administrator' using errcode = '42501';
  end if;

  -- Lock both profiles in a consistent order. Concurrent demotions cannot remove both admins.
  perform id from public.profiles
  where id in (auth.uid(), target_profile_id)
  order by id for update;
  if not uce_private.is_admin() then
    raise exception 'Administrator access is no longer available' using errcode = '42501';
  end if;

  select role into strict previous_role from public.profiles where id = target_profile_id;
  if previous_role <> new_role and (
    exists (select 1 from public.projects where created_by = target_profile_id
            or responsible_professor_id = target_profile_id)
    or exists (select 1 from public.project_members where profile_id = target_profile_id)
  ) then
    raise exception 'Role is tied to an academic project' using errcode = '23514';
  end if;

  update public.profiles set role = new_role, status = new_status where id = target_profile_id;
end;
$$;

create function public.create_project(target_discipline_id uuid, target_term_id uuid, professor_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  new_project_id uuid;
  new_version_id uuid;
begin
  if uce_private.active_role() is distinct from 'student'::public.account_role then
    raise exception 'Approved student required' using errcode = '42501';
  end if;

  perform id from public.profiles
  where id in (auth.uid(), professor_id) order by id for share;
  if uce_private.active_role() is distinct from 'student'::public.account_role then
    raise exception 'Approved student required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles
                 where id = professor_id and role = 'professor' and status = 'approved') then
    raise exception 'An approved professor is required' using errcode = '23514';
  end if;

  insert into public.projects (discipline_id, academic_term_id, responsible_professor_id, created_by)
  values (target_discipline_id, target_term_id, professor_id, auth.uid())
  returning id into new_project_id;
  insert into public.project_members (project_id, profile_id, can_edit)
  values (new_project_id, auth.uid(), true);
  insert into public.project_versions (project_id, version_number)
  values (new_project_id, 1) returning id into new_version_id;
  update public.projects set working_version_id = new_version_id where id = new_project_id;
  return new_project_id;
end;
$$;

create function uce_private.lock_editable_version(target_project_id uuid, target_version_id uuid)
returns public.version_status language plpgsql security definer set search_path = ''
as $$
declare
  working_id uuid;
  working_status public.version_status;
begin
  select working_version_id into working_id from public.projects where id = target_project_id for update;
  if not uce_private.can_edit(target_project_id) then
    raise exception 'Project edit permission required' using errcode = '42501';
  end if;
  if working_id is null or working_id is distinct from target_version_id then
    raise exception 'The requested version is not the working version' using errcode = '23514';
  end if;
  select status into strict working_status from public.project_versions where id = working_id;
  if working_status not in ('draft', 'changes_requested') then
    raise exception 'The working version is locked for review' using errcode = '23514';
  end if;
  return working_status;
end;
$$;

create function public.set_project_member(
  target_project_id uuid, target_profile_id uuid,
  allow_edit boolean default false, remove_member boolean default false
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  project public.projects;
begin
  select * into project from public.projects where id = target_project_id for update;
  if not found or not uce_private.can_review(target_project_id) then
    raise exception 'Project reviewer permission required' using errcode = '42501';
  end if;
  if target_profile_id = project.created_by or exists (
    select 1 from public.project_versions where id = project.working_version_id and status = 'in_review'
  ) then
    raise exception 'The creator or roster under review cannot be changed' using errcode = '23514';
  end if;
  if remove_member then
    delete from public.project_members where project_id = target_project_id and profile_id = target_profile_id;
    return;
  end if;

  perform id from public.profiles
  where id = target_profile_id and role = 'student' and status = 'approved' for share;
  if not found then
    raise exception 'Only approved students can be added' using errcode = '23514';
  end if;
  insert into public.project_members (project_id, profile_id, can_edit)
  values (target_project_id, target_profile_id, allow_edit)
  on conflict (project_id, profile_id) do update set can_edit = excluded.can_edit;
end;
$$;

create function public.assign_responsible_professor(target_project_id uuid, professor_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not uce_private.is_admin() then
    raise exception 'Approved administrator required' using errcode = '42501';
  end if;
  perform id from public.projects where id = target_project_id for update;
  if not found then
    raise exception 'Project does not exist' using errcode = '23503';
  end if;
  perform id from public.profiles
  where id = professor_id and role = 'professor' and status = 'approved' for share;
  if not found then
    raise exception 'An approved professor is required' using errcode = '23514';
  end if;
  update public.projects set responsible_professor_id = professor_id where id = target_project_id;
end;
$$;

create function public.save_project_version(
  target_project_id uuid, target_version_id uuid, new_title text, new_description text,
  new_objectives text, new_methodology text default null, new_results text default null
)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform uce_private.lock_editable_version(target_project_id, target_version_id);
  update public.project_versions
  set title = nullif(btrim(new_title), ''), description = nullif(btrim(new_description), ''),
      objectives = nullif(btrim(new_objectives), ''), methodology = nullif(btrim(new_methodology), ''),
      results = nullif(btrim(new_results), '')
  where id = target_version_id;
end;
$$;

create function public.open_project_revision(target_project_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  project public.projects;
  new_version_id uuid;
begin
  select * into project from public.projects where id = target_project_id for update;
  if not uce_private.can_edit(target_project_id) then
    raise exception 'Project edit permission required' using errcode = '42501';
  end if;
  if project.working_version_id is not null or project.published_version_id is null then
    raise exception 'A published version and no open revision are required' using errcode = '23514';
  end if;

  insert into public.project_versions (project_id, version_number, title, description, objectives, methodology, results)
  select project_id, version_number + 1, title, description, objectives, methodology, results
  from public.project_versions where id = project.published_version_id
  returning id into new_version_id;
  update public.projects set working_version_id = new_version_id where id = target_project_id;
  return new_version_id;
end;
$$;

create function public.add_project_asset(
  target_project_id uuid, target_version_id uuid, material_kind public.asset_kind,
  material_label text, url text default null, object_path text default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  new_asset_id uuid;
begin
  perform uce_private.lock_editable_version(target_project_id, target_version_id);
  if material_kind in ('image', 'document') and not exists (
    select 1 from storage.objects
    where bucket_id = 'uce-project-materials' and name = object_path and
      ((material_kind = 'image' and metadata ->> 'mimetype' in ('image/jpeg', 'image/png', 'image/webp'))
       or (material_kind = 'document' and metadata ->> 'mimetype' = 'application/pdf'))
  ) then
    raise exception 'Missing object or incompatible MIME type' using errcode = '23514';
  end if;

  insert into public.project_assets (version_id, kind, label, external_url, storage_path)
  values (target_version_id, material_kind, btrim(material_label), btrim(url), object_path)
  returning id into new_asset_id;
  return new_asset_id;
end;
$$;

create function public.remove_project_asset(target_project_id uuid, target_version_id uuid, target_asset_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform uce_private.lock_editable_version(target_project_id, target_version_id);
  delete from public.project_assets where id = target_asset_id and version_id = target_version_id;
end;
$$;

create function public.submit_project_version(target_project_id uuid, target_version_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  submission_token uuid := gen_random_uuid();
begin
  perform uce_private.lock_editable_version(target_project_id, target_version_id);

  if not exists (
    select 1 from public.projects p join public.profiles f on f.id = p.responsible_professor_id
    where p.id = target_project_id and f.role = 'professor' and f.status = 'approved'
  ) or not exists (
    select 1 from public.project_members m join public.profiles s on s.id = m.profile_id
    where m.project_id = target_project_id and s.role = 'student' and s.status = 'approved'
  ) then
    raise exception 'An approved professor and at least one approved student are required' using errcode = '23514';
  end if;

  -- Required content is guarded by the version table constraint at this transition.
  update public.project_versions
  set status = 'in_review', submitted_at = clock_timestamp(), review_token = submission_token,
      review_notes = null, reviewed_by = null, reviewed_at = null
  where id = target_version_id;
  return submission_token;
end;
$$;

create function public.review_project_version(
  target_project_id uuid, target_version_id uuid, submission_token uuid, approve boolean, notes text default null
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  working_id uuid;
begin
  select working_version_id into working_id from public.projects where id = target_project_id for update;
  if not found or not uce_private.can_review(target_project_id) then
    raise exception 'Project reviewer permission required' using errcode = '42501';
  end if;
  if approve is null or working_id is null or working_id is distinct from target_version_id then
    raise exception 'Invalid review target or decision' using errcode = '23514';
  end if;

  update public.project_versions
  set status = case when approve then 'approved'::public.version_status
                    else 'changes_requested'::public.version_status end,
      review_notes = case when approve then null else btrim(notes) end,
      reviewed_by = auth.uid(), reviewed_at = clock_timestamp()
  where id = target_version_id and status = 'in_review' and review_token = submission_token;
  if not found then
    raise exception 'The submission has changed or is no longer under review' using errcode = '23514';
  end if;
  if approve then
    update public.projects set published_version_id = target_version_id, working_version_id = null
    where id = target_project_id;
  end if;
end;
$$;

revoke all on function uce_private.lock_editable_version(uuid, uuid)
from public, anon, authenticated, service_role;

revoke all on function public.set_account_access(uuid, public.account_role, public.account_status),
  public.create_project(uuid, uuid, uuid), public.set_project_member(uuid, uuid, boolean, boolean),
  public.assign_responsible_professor(uuid, uuid), public.save_project_version(uuid, uuid, text, text, text, text, text),
  public.open_project_revision(uuid), public.add_project_asset(uuid, uuid, public.asset_kind, text, text, text),
  public.remove_project_asset(uuid, uuid, uuid), public.submit_project_version(uuid, uuid),
  public.review_project_version(uuid, uuid, uuid, boolean, text)
from public, anon, authenticated, service_role;
grant execute on function public.set_account_access(uuid, public.account_role, public.account_status),
  public.create_project(uuid, uuid, uuid), public.set_project_member(uuid, uuid, boolean, boolean),
  public.assign_responsible_professor(uuid, uuid), public.save_project_version(uuid, uuid, text, text, text, text, text),
  public.open_project_revision(uuid), public.add_project_asset(uuid, uuid, public.asset_kind, text, text, text),
  public.remove_project_asset(uuid, uuid, uuid), public.submit_project_version(uuid, uuid),
  public.review_project_version(uuid, uuid, uuid, boolean, text)
to authenticated;
