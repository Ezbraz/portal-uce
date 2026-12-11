update storage.buckets set file_size_limit = 5242880 where id = 'uce-project-materials';

-- Keep the signature for link callers, but never accept a caller-supplied object path.
create or replace function public.add_project_asset(
  target_project_id uuid, target_version_id uuid, material_kind public.asset_kind,
  material_label text, url text default null, object_path text default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_asset_id uuid;
begin
  perform uce_private.lock_editable_version(target_project_id, target_version_id);
  if material_kind is distinct from 'link' or object_path is not null then
    raise exception 'File associations require a verified upload' using errcode = '42501';
  end if;
  insert into public.project_assets (version_id, kind, label, external_url)
  values (target_version_id, 'link', btrim(material_label), btrim(url))
  returning id into new_asset_id;
  return new_asset_id;
end;
$$;

create table uce_private.material_uploads (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  version_id uuid not null references public.project_versions(id) on delete cascade,
  version_updated_at timestamptz not null,
  replaces_asset_id uuid,
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  byte_count integer not null check (byte_count between 1 and 5242880),
  label text not null check (char_length(btrim(label)) between 1 and 160),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default (clock_timestamp() + interval '10 minutes'),
  attached_asset_id uuid
);
create index material_uploads_actor_created_idx on uce_private.material_uploads (actor_id, created_at);
revoke all on uce_private.material_uploads from public, anon, authenticated, service_role;

-- Project lock serializes team mutations, uploads and submission. Profile lock
-- serializes approval/disable changes, using the same order as roster changes.
create function uce_private.lock_material_upload(
  actor uuid, target_project_id uuid, target_version_id uuid, replacement_id uuid
)
returns timestamptz language plpgsql set search_path = ''
as $$
declare
  current_version uuid;
  version_time timestamptz;
begin
  select working_version_id into current_version from public.projects
    where id = target_project_id for update;
  perform id from public.profiles where id = actor and role = 'student' and status = 'approved' for share;
  if not found or not exists (
    select 1 from public.project_members
    where project_id = target_project_id and profile_id = actor and can_edit
  ) then
    raise exception 'Project editor required' using errcode = '42501';
  end if;
  if current_version is null or current_version is distinct from target_version_id then
    raise exception 'Editable version required' using errcode = '23514';
  end if;
  select updated_at into version_time from public.project_versions
    where id = current_version and status in ('draft', 'changes_requested');
  if not found then
    raise exception 'Editable version required' using errcode = '23514';
  end if;
  if replacement_id is not null and not exists (
    select 1 from public.project_assets
    where id = replacement_id and version_id = current_version and kind in ('image', 'document')
  ) then
    raise exception 'Replacement must target a file in the working version' using errcode = '23514';
  end if;
  if replacement_id is null and (
    select count(*) from public.project_assets where version_id = current_version and kind in ('image', 'document')
  ) >= 12 then
    raise exception 'Working version file limit reached' using errcode = 'PT422';
  end if;
  return version_time;
end;
$$;
revoke all on function uce_private.lock_material_upload(uuid, uuid, uuid, uuid)
from public, anon, authenticated, service_role;

create function public.prepare_material_upload(
  actor uuid, target_project_id uuid, target_version_id uuid, content_type text,
  content_size integer, material_label text, replacement_id uuid default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  version_time timestamptz;
  operation_id uuid;
begin
  version_time := uce_private.lock_material_upload(actor, target_project_id, target_version_id, replacement_id);
  if uce_private.take_ingress_slot('material:actor:' || actor::text, 6) is not true then
    raise exception 'Upload rate limit reached' using errcode = 'PT429';
  end if;
  if (select count(*) from uce_private.material_uploads
        where actor_id = actor and created_at >= clock_timestamp() - interval '24 hours') >= 20
    or uce_private.take_ingress_slot('material:global', 60) is not true then
    raise exception 'Upload rate limit reached' using errcode = 'PT429';
  end if;
  insert into uce_private.material_uploads
    (actor_id, project_id, version_id, version_updated_at, replaces_asset_id, mime, byte_count, label)
  values (actor, target_project_id, target_version_id, version_time, replacement_id, content_type, content_size, btrim(material_label))
  returning id into operation_id;
  return operation_id;
end;
$$;

create function public.complete_material_upload(actor uuid, operation_id uuid)
returns public.project_assets language plpgsql security definer set search_path = ''
as $$
declare
  operation uce_private.material_uploads;
  asset public.project_assets;
  object_name text;
  version_time timestamptz;
begin
  select * into operation from uce_private.material_uploads
    where id = operation_id and actor_id = actor for update;
  if not found then
    raise exception 'Upload operation not owned by this user' using errcode = '42501';
  end if;
  if operation.attached_asset_id is not null or operation.expires_at <= clock_timestamp() then
    raise exception 'Upload operation is closed' using errcode = '23514';
  end if;
  version_time := uce_private.lock_material_upload(actor, operation.project_id, operation.version_id, operation.replaces_asset_id);
  if version_time is distinct from operation.version_updated_at or operation.expires_at <= clock_timestamp() then
    raise exception 'Version or upload operation changed' using errcode = '23514';
  end if;
  object_name := operation.version_id::text || '/' || operation.id::text;
  if not exists (
    select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = object_name
      and metadata ->> 'mimetype' = operation.mime and metadata ->> 'size' = operation.byte_count::text
  ) then
    raise exception 'Verified object unavailable' using errcode = '23514';
  end if;

  insert into public.project_assets (version_id, kind, label, storage_path)
  values (operation.version_id,
    case when operation.mime = 'application/pdf' then 'document'::public.asset_kind else 'image'::public.asset_kind end,
    operation.label, object_name)
  returning * into asset;
  if operation.replaces_asset_id is not null then
    delete from public.project_assets where id = operation.replaces_asset_id and version_id = operation.version_id;
  end if;
  update uce_private.material_uploads set attached_asset_id = asset.id where id = operation_id;
  return asset;
end;
$$;

revoke all on function public.prepare_material_upload(uuid, uuid, uuid, text, integer, text, uuid),
  public.complete_material_upload(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.prepare_material_upload(uuid, uuid, uuid, text, integer, text, uuid),
  public.complete_material_upload(uuid, uuid) to service_role;
