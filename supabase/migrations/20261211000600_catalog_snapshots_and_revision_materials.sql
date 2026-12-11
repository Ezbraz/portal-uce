alter table public.profiles
  add column catalog_id uuid not null default gen_random_uuid() unique;

alter table public.project_versions
  add column target_audience text check (char_length(target_audience) <= 4000),
  add column activities text check (char_length(activities) <= 16000),
  add column partners text check (char_length(partners) <= 4000),
  add column project_stage text check (char_length(project_stage) <= 120),
  add column starts_on date,
  add column ends_on date,
  add constraint project_versions_date_order check (ends_on >= starts_on);

create table uce_private.project_team_snapshots (
  version_id uuid primary key references public.project_versions(id) on delete cascade,
  professor_catalog_id uuid not null,
  professor_name text not null,
  student_names text[] not null
);
create index project_team_snapshots_professor_idx
  on uce_private.project_team_snapshots (professor_catalog_id);
revoke all on uce_private.project_team_snapshots from public, anon, authenticated, service_role;

create function uce_private.capture_project_team(target_version_id uuid)
returns void language sql set search_path = ''
as $$
  insert into uce_private.project_team_snapshots (version_id, professor_catalog_id, professor_name, student_names)
  select v.id, professor.catalog_id, professor.display_name, array(
    select student.display_name
    from public.project_members m join public.profiles student on student.id = m.profile_id
    where m.project_id = p.id and student.role = 'student'
    order by student.display_name, student.id
  )
  from public.project_versions v
  join public.projects p on p.id = v.project_id
  join public.profiles professor on professor.id = p.responsible_professor_id
  where v.id = target_version_id and v.status = 'approved';
$$;

-- Existing publications have no historical roster. Take a baseline from current assignments.
select uce_private.capture_project_team(published_version_id)
from public.projects where published_version_id is not null;

create function uce_private.snapshot_approved_project_team()
returns trigger language plpgsql set search_path = ''
as $$
begin
  perform uce_private.capture_project_team(new.id);
  return new;
end;
$$;

-- The protected review RPC holds the project lock throughout approval and publish.
create trigger project_versions_snapshot_team after update of status on public.project_versions
  for each row when (old.status <> 'approved' and new.status = 'approved')
  execute function uce_private.snapshot_approved_project_team();

revoke all on function uce_private.capture_project_team(uuid), uce_private.snapshot_approved_project_team()
from public, anon, authenticated, service_role;

create or replace view public.published_projects with (security_barrier = true, security_invoker = false) as
select p.id, p.discipline_id, p.academic_term_id, v.id as version_id, v.version_number,
       v.title, v.description, v.objectives, v.methodology, v.results, v.reviewed_at as published_at,
       team.professor_catalog_id, team.professor_name, team.student_names,
       v.target_audience, v.activities, v.partners, v.project_stage, v.starts_on, v.ends_on
from public.projects p
join public.project_versions v on v.project_id = p.id and v.id = p.published_version_id
join uce_private.project_team_snapshots team on team.version_id = v.id
where v.status = 'approved';

create function public.save_project_details(
  target_project_id uuid, target_version_id uuid,
  new_target_audience text default null, new_activities text default null,
  new_partners text default null, new_project_stage text default null,
  new_starts_on date default null, new_ends_on date default null
)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform uce_private.lock_editable_version(target_project_id, target_version_id);
  update public.project_versions
  set target_audience = nullif(btrim(new_target_audience), ''),
      activities = nullif(btrim(new_activities), ''),
      partners = nullif(btrim(new_partners), ''),
      project_stage = nullif(btrim(new_project_stage), ''),
      starts_on = new_starts_on,
      ends_on = new_ends_on
  where id = target_version_id;
end;
$$;

revoke all on function public.save_project_details(uuid, uuid, text, text, text, text, date, date)
from public, anon, authenticated, service_role;
grant execute on function public.save_project_details(uuid, uuid, text, text, text, text, date, date)
to authenticated;

-- Keep per-version metadata and share only the immutable Storage object.
alter table public.project_assets
  add column storage_origin_version_id uuid references public.project_versions(id),
  drop constraint project_assets_storage_path_key,
  drop constraint project_assets_check,
  add constraint project_assets_version_storage_key unique (version_id, storage_path),
  add constraint project_assets_source_check check (
    (kind = 'link' and external_url is not null and storage_path is null and storage_origin_version_id is null)
    or (kind in ('image', 'document') and external_url is null and storage_path is not null
        and storage_path ~ ('^' || coalesce(storage_origin_version_id, version_id)::text
          || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
  );
create index project_assets_storage_path_idx on public.project_assets (storage_path) where storage_path is not null;
create index project_assets_storage_origin_idx on public.project_assets (storage_origin_version_id)
  where storage_origin_version_id is not null;

create or replace function public.open_project_revision(target_project_id uuid)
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

  insert into public.project_versions (
    project_id, version_number, title, description, objectives, methodology, results,
    target_audience, activities, partners, project_stage, starts_on, ends_on
  )
  select project_id, version_number + 1, title, description, objectives, methodology, results,
         target_audience, activities, partners, project_stage, starts_on, ends_on
  from public.project_versions where id = project.published_version_id
  returning id into new_version_id;

  insert into public.project_assets (
    version_id, kind, label, external_url, storage_path, storage_origin_version_id
  )
  select new_version_id, kind, label, external_url, storage_path,
         case when storage_path is not null then coalesce(storage_origin_version_id, version_id) end
  from public.project_assets where version_id = project.published_version_id;

  update public.projects set working_version_id = new_version_id where id = target_project_id;
  return new_version_id;
end;
$$;
