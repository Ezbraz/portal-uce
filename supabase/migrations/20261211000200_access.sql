create function uce_private.active_role()
returns public.account_role language sql stable security definer set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid()) and status = 'approved';
$$;

create function uce_private.can_manage_own_profile()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and status <> 'disabled'
  );
$$;

create function uce_private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(uce_private.active_role() = 'admin', false);
$$;

create function uce_private.can_review(target_project_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select uce_private.is_admin() or (
    uce_private.active_role() is not distinct from 'professor'::public.account_role
    and exists (
      select 1 from public.projects
      where id = target_project_id and responsible_professor_id = (select auth.uid())
    )
  );
$$;

create function uce_private.can_edit(target_project_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select uce_private.active_role() is not distinct from 'student'::public.account_role
    and exists (
      select 1 from public.project_members
      where project_id = target_project_id and profile_id = (select auth.uid()) and can_edit
    );
$$;

create function uce_private.can_read_project(target_project_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select uce_private.can_review(target_project_id) or (
    uce_private.active_role() is not distinct from 'student'::public.account_role
    and exists (
      select 1 from public.project_members
      where project_id = target_project_id and profile_id = (select auth.uid())
    )
  );
$$;

create function uce_private.can_read_version(target_version_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.project_versions
    where id = target_version_id and uce_private.can_read_project(project_id)
  );
$$;

revoke all on all functions in schema uce_private from public, anon, authenticated, service_role;
grant execute on function uce_private.active_role(), uce_private.can_manage_own_profile(),
  uce_private.is_admin(), uce_private.can_review(uuid), uce_private.can_read_project(uuid),
  uce_private.can_read_version(uuid) to authenticated;

grant select on public.disciplines, public.academic_terms to anon, authenticated;
create policy disciplines_read on public.disciplines for select to anon, authenticated using (true);
create policy academic_terms_read on public.academic_terms for select to anon, authenticated using (true);

grant select on public.profiles, public.profile_academic_data to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert (profile_id, enrollment_number, academic_program),
  update (enrollment_number, academic_program) on public.profile_academic_data to authenticated;

create policy profiles_read on public.profiles for select to authenticated
  using ((id = (select auth.uid()) and status <> 'disabled') or (select uce_private.is_admin()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid()) and status <> 'disabled')
  with check (id = (select auth.uid()) and status <> 'disabled');
create policy academic_data_read on public.profile_academic_data for select to authenticated
  using ((profile_id = (select auth.uid()) and (select uce_private.can_manage_own_profile()))
         or (select uce_private.is_admin()));
create policy academic_data_insert_self on public.profile_academic_data for insert to authenticated
  with check (profile_id = (select auth.uid()) and (select uce_private.can_manage_own_profile()));
create policy academic_data_update_self on public.profile_academic_data for update to authenticated
  using (profile_id = (select auth.uid()) and (select uce_private.can_manage_own_profile()))
  with check (profile_id = (select auth.uid()) and (select uce_private.can_manage_own_profile()));

grant select on public.projects, public.project_members, public.project_versions, public.project_assets,
  public.comments, public.proposals, public.proposal_contacts, public.proposal_projects to authenticated;

create policy projects_read on public.projects for select to authenticated
  using (uce_private.can_read_project(id));
create policy project_members_read on public.project_members for select to authenticated
  using (uce_private.can_read_project(project_id));
create policy project_versions_read on public.project_versions for select to authenticated
  using (uce_private.can_read_project(project_id));
create policy project_assets_read on public.project_assets for select to authenticated
  using (uce_private.can_read_version(version_id));
create policy comments_read_moderators on public.comments for select to authenticated
  using (uce_private.can_review(project_id));
create policy proposals_read_moderators on public.proposals for select to authenticated
  using ((select uce_private.is_admin()));
create policy proposal_contacts_read_moderators on public.proposal_contacts for select to authenticated
  using ((select uce_private.is_admin()));
create policy proposal_projects_read on public.proposal_projects for select to authenticated
  using (uce_private.can_read_project(project_id));

-- Curated read models. The migration owner bypasses table RLS; the explicit predicates
-- and projections are the full public boundary. DML privileges are revoked below.
create view public.published_projects with (security_barrier = true, security_invoker = false) as
select p.id, p.discipline_id, p.academic_term_id, v.id as version_id, v.version_number,
       v.title, v.description, v.objectives, v.methodology, v.results, v.reviewed_at as published_at
from public.projects p
join public.project_versions v on v.project_id = p.id and v.id = p.published_version_id
where v.status = 'approved';

create view public.published_project_assets with (security_barrier = true, security_invoker = false) as
select a.id, p.id as project_id, a.version_id, a.kind, a.label, a.external_url, a.storage_path, a.created_at
from public.project_assets a join public.published_projects p on p.version_id = a.version_id;

create view public.published_project_comments with (security_barrier = true, security_invoker = false) as
select c.id, c.project_id, c.author_name, c.body, c.created_at
from public.comments c join public.published_projects p on p.id = c.project_id
where c.moderation_status = 'approved';

create view public.approved_proposals with (security_barrier = true, security_invoker = false) as
select id, kind, title, description, development_stage, created_at
from public.proposals where moderation_status = 'approved';

create view public.project_people with (security_barrier = true, security_invoker = false) as
select id, display_name, role from public.profiles
where status = 'approved' and (
  (role = 'professor' and (select uce_private.active_role()) is not null)
  or (role = 'student' and (select uce_private.active_role()) in ('professor', 'admin'))
);

revoke all on table public.published_projects, public.published_project_assets,
  public.published_project_comments, public.approved_proposals, public.project_people
from public, anon, authenticated, service_role;
grant select on public.published_projects, public.published_project_assets,
  public.published_project_comments, public.approved_proposals to anon, authenticated;
grant select on public.project_people to authenticated;

grant select, insert (proposal_id) on public.interests to authenticated;
create policy interests_read on public.interests for select to authenticated
  using ((select uce_private.is_admin()) or (
    profile_id = (select auth.uid()) and (select uce_private.active_role()) in ('student', 'professor')
  ));
create policy interests_insert_self on public.interests for insert to authenticated
  with check (
    profile_id = (select auth.uid()) and (select uce_private.active_role()) in ('student', 'professor')
    and exists (select 1 from public.approved_proposals p where p.id = proposal_id)
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uce-project-materials', 'uce-project-materials', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

create function uce_private.is_public_material(object_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.published_project_assets where storage_path = object_name);
$$;

create function uce_private.can_read_material(object_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.project_assets
    where storage_path = object_name and uce_private.can_read_version(version_id)
  );
$$;

revoke all on function uce_private.is_public_material(text), uce_private.can_read_material(text)
from public, anon, authenticated, service_role;
grant execute on function uce_private.is_public_material(text) to anon, authenticated;
grant execute on function uce_private.can_read_material(text) to authenticated;

create policy uce_materials_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'uce-project-materials'
    and (select storage.allow_only_operation('object.get_authenticated'))
    and uce_private.is_public_material(name));
create policy uce_materials_team_read on storage.objects for select to authenticated
  using (bucket_id = 'uce-project-materials'
    and (select storage.allow_only_operation('object.get_authenticated'))
    and uce_private.can_read_material(name));

-- Restrict broad policies that might be added later for unrelated buckets.
create policy uce_materials_anon_read_boundary on storage.objects as restrictive for select to anon
  using (bucket_id <> 'uce-project-materials' or (
    (select storage.allow_only_operation('object.get_authenticated'))
    and uce_private.is_public_material(name)
  ));
create policy uce_materials_user_read_boundary on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'uce-project-materials' or (
    (select storage.allow_only_operation('object.get_authenticated'))
    and (uce_private.is_public_material(name) or uce_private.can_read_material(name))
  ));
create policy uce_materials_no_client_insert on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'uce-project-materials');
create policy uce_materials_no_client_update on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'uce-project-materials') with check (bucket_id <> 'uce-project-materials');
create policy uce_materials_no_client_delete on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'uce-project-materials');
