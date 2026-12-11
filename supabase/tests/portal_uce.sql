-- Run as postgres against an isolated, migrated local database. All fixtures roll back.
begin;

create function pg_temp.check_that(condition boolean, description text)
returns void language plpgsql as $$
begin
  if condition is not true then
    raise exception 'Test failed: %', description;
  end if;
  raise notice 'OK: %', description;
end;
$$;

create function pg_temp.expect_error(command text, expected_state text, description text)
returns void language plpgsql as $$
begin
  execute command;
  raise exception 'Test failed: % did not raise %', description, expected_state;
exception when others then
  if sqlstate <> expected_state then
    raise;
  end if;
  raise notice 'OK: % [%]', description, expected_state;
end;
$$;

create function pg_temp.fixture(name text)
returns uuid language sql stable as $$
  select current_setting('uce.test_' || name)::uuid;
$$;

-- Test helpers preserve fields when an existing scenario changes only one subset.
create function pg_temp.save_fixture(
  project uuid, version uuid, title text default null, description text default null,
  objectives text default null, methodology text default null, audience text default null,
  activities text default null, partners text default null, stage text default null,
  starts_on date default null, ends_on date default null, submit boolean default false
) returns timestamptz language plpgsql as $$
declare v public.project_versions;
begin
  select * into v from public.project_versions where id = version;
  return public.save_project_work(project, version, v.updated_at,
    coalesce(title, v.title, ''), coalesce(description, v.description, ''),
    coalesce(objectives, v.objectives, ''), coalesce(methodology, v.methodology, ''),
    coalesce(v.results, ''), coalesce(audience, v.target_audience, ''),
    coalesce(activities, v.activities, ''), coalesce(partners, v.partners, ''),
    coalesce(stage, v.project_stage, ''), coalesce(starts_on, v.starts_on),
    coalesce(ends_on, v.ends_on), submit);
end;
$$;

create function pg_temp.test_save_version(project uuid, version uuid, title text, description text, objectives text, methodology text default null)
returns timestamptz language sql as $$
  select pg_temp.save_fixture(project, version, title, description, objectives, methodology);
$$;

create function pg_temp.test_save_details(project uuid, version uuid, audience text default null, activities text default null,
  partners text default null, stage text default null, new_starts_on date default null, new_ends_on date default null)
returns timestamptz language sql as $$
  select pg_temp.save_fixture(project, version, audience => audience, activities => activities,
    partners => partners, stage => stage, starts_on => new_starts_on, ends_on => new_ends_on);
$$;

create function pg_temp.test_submit_version(project uuid, version uuid)
returns uuid language plpgsql as $$
begin
  perform pg_temp.save_fixture(project, version, submit => true);
  return (select review_token from public.project_versions where id = version);
end;
$$;

-- Model the trusted Edge + Storage boundary. The real HTTP path has its own suite.
create function pg_temp.store_material(version uuid, operation uuid, mime text, byte_count integer)
returns void language sql security definer set search_path = ''
as $$
  insert into storage.objects (bucket_id, name, metadata)
  values ('uce-project-materials', version::text || '/' || operation::text,
          jsonb_build_object('mimetype', mime, 'size', byte_count));
$$;

select set_config('uce.test_student', gen_random_uuid()::text, true),
       set_config('uce.test_other', gen_random_uuid()::text, true),
       set_config('uce.test_professor', gen_random_uuid()::text, true),
       set_config('uce.test_unassigned', gen_random_uuid()::text, true),
       set_config('uce.test_admin', gen_random_uuid()::text, true),
       set_config('uce.test_pending', gen_random_uuid()::text, true),
       set_config('uce.test_disabled', gen_random_uuid()::text, true),
       set_config('uce.test_term', gen_random_uuid()::text, true);

insert into auth.users (id, raw_user_meta_data, is_anonymous)
select pg_temp.fixture(n),
       jsonb_build_object('display_name', 'Conta fictícia ' || n, 'role', 'admin', 'status', 'approved'),
       false
from unnest(array['student', 'other', 'professor', 'unassigned', 'admin', 'pending', 'disabled']) as n;

select pg_temp.check_that(
  (select count(*) = 7 and bool_and(role = 'student' and status = 'pending') from public.profiles
   where id in (select pg_temp.fixture(n)
                from unnest(array['student', 'other', 'professor', 'unassigned', 'admin', 'pending', 'disabled']) as n)),
  'Auth metadata cannot set role or status'
);
select pg_temp.check_that(
  (select count(*) = 3 from public.disciplines where code in ('UCE-I', 'UCE-II', 'UCE-III')),
  'reference discipline seed'
);

update public.profiles set role = 'admin', status = 'approved' where id = pg_temp.fixture('admin');
insert into public.academic_terms (id, code, starts_on, ends_on)
values (pg_temp.fixture('term'), 'TEST-' || left(pg_temp.fixture('term')::text, 12), '2026-08-10', '2026-12-18');

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select public.set_account_access(pg_temp.fixture('professor'), 'professor', 'approved');
select public.set_account_access(pg_temp.fixture('unassigned'), 'professor', 'approved');
select public.set_account_access(pg_temp.fixture('student'), 'student', 'approved');
select public.set_account_access(pg_temp.fixture('other'), 'student', 'approved');
select public.set_account_access(pg_temp.fixture('disabled'), 'student', 'disabled');
select pg_temp.expect_error(
  $$select public.set_account_access(pg_temp.fixture('admin'), 'student', 'disabled')$$,
  '42501', 'admin cannot change own role or status'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture('pending')::text, true);
select pg_temp.expect_error(
  $$update public.profiles set role = 'admin', status = 'approved' where id = auth.uid()$$,
  '42501', 'direct self-promotion denied'
);
select pg_temp.expect_error(
  $$select public.set_account_access(auth.uid(), 'admin', 'approved')$$,
  '42501', 'RPC self-promotion denied'
);
select pg_temp.expect_error(
  $$select public.create_project((select id from public.disciplines where code = 'UCE-I'),
                                pg_temp.fixture('term'), pg_temp.fixture('professor'))$$,
  '42501', 'pending student cannot create project'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
insert into public.profile_academic_data (profile_id, enrollment_number) values (auth.uid(), 'FICTICIA-01');
select pg_temp.expect_error(
  $$select public.create_project((select id from public.disciplines where code = 'UCE-I'),
                                gen_random_uuid(), pg_temp.fixture('professor'))$$,
  '23503', 'foreign key requires existing academic term'
);
select set_config('uce.test_project', public.create_project(
  (select id from public.disciplines where code = 'UCE-I'), pg_temp.fixture('term'), pg_temp.fixture('professor')
)::text, true);
select set_config('uce.test_version', working_version_id::text, true)
from public.projects where id = pg_temp.fixture('project');
select pg_temp.expect_error(
  $$select * from public.search_project_students(pg_temp.fixture('project'), 'Conta')$$,
  '42501', 'student cannot search team candidates'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('unassigned')::text, true);
select pg_temp.expect_error(
  $$select * from public.search_project_students(pg_temp.fixture('project'), 'Conta')$$,
  '42501', 'another professor cannot search this project team'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select pg_temp.check_that(
  (select count(*) = 1 and bool_and(profile_id = pg_temp.fixture('other'))
   from public.search_project_students(pg_temp.fixture('project'), 'conta'))
  and not exists (select 1 from public.search_project_students(pg_temp.fixture('project'), 'co')),
  'responsible professor searches only approved unlinked students by name prefix'
);
select pg_temp.check_that(not exists (select 1 from public.project_people where role = 'student'),
  'reference view no longer exposes a global student directory');
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select set_config('uce.test_second_project', public.create_project(
  (select id from public.disciplines where code = 'UCE-II'), pg_temp.fixture('term'), pg_temp.fixture('professor')
)::text, true);
reset role;
select pg_temp.expect_error(
  $$update public.projects set working_version_id = pg_temp.fixture('version') where id = pg_temp.fixture('second_project')$$,
  '23503', 'a project cannot reference another project version'
);
set local role authenticated;
select pg_temp.check_that(
  (select count(*) = 1 and bool_and(can_edit)
   from public.project_members where project_id = pg_temp.fixture('project') and profile_id = auth.uid()),
  'project creation adds creator and editable draft'
);
select pg_temp.expect_error(
  $$select public.save_project_version(pg_temp.fixture('project'), pg_temp.fixture('version'), 'Bypass', '', '')$$,
  '42501', 'authorized editor cannot bypass the concurrency check using old content RPC'
);
select pg_temp.expect_error(
  $$select public.save_project_details(pg_temp.fixture('project'), pg_temp.fixture('version'), 'Bypass')$$,
  '42501', 'authorized editor cannot bypass the concurrency check using old details RPC'
);
select pg_temp.expect_error(
  $$select public.submit_project_version(pg_temp.fixture('project'), pg_temp.fixture('version'))$$,
  '42501', 'authorized editor cannot bypass the concurrency check using old submit RPC'
);
select pg_temp.expect_error(
  $$select pg_temp.test_submit_version(pg_temp.fixture('project'), pg_temp.fixture('version'))$$,
  '23514', 'incomplete draft cannot be submitted'
);
select pg_temp.test_save_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                   'Primeira versão', 'Descrição fictícia', 'Objetivos fictícios');
select public.add_project_asset(pg_temp.fixture('project'), pg_temp.fixture('version'), 'link',
                                'Material inicial', 'https://example.invalid/publicacao');
select pg_temp.test_save_details(pg_temp.fixture('project'), pg_temp.fixture('version'),
  'Comunidade fictícia', 'Oficinas', 'Parceiro fictício', 'Em andamento', '2026-08-10', '2026-12-18');
select pg_temp.expect_error(
  $$select pg_temp.test_save_details(pg_temp.fixture('project'), pg_temp.fixture('version'),
      new_starts_on => '2026-12-18', new_ends_on => '2026-08-10')$$,
  '23514', 'project completion cannot precede the start date'
);
set local role service_role;
select set_config('uce.test_original_operation', public.prepare_material_upload(
  pg_temp.fixture('student'), pg_temp.fixture('project'), pg_temp.fixture('version'),
  'application/pdf', 100, 'Documento inicial')::text, true);
select set_config('uce.test_original_object', pg_temp.fixture('version')::text || '/' || pg_temp.fixture('original_operation')::text, true);
select pg_temp.store_material(pg_temp.fixture('version'), pg_temp.fixture('original_operation'), 'application/pdf', 100);
select public.complete_material_upload(pg_temp.fixture('student'), pg_temp.fixture('original_operation'));
set local role authenticated;

select set_config('request.jwt.claim.sub', pg_temp.fixture('other')::text, true);
select pg_temp.check_that(
  not exists (select 1 from public.projects where id = pg_temp.fixture('project'))
  and not exists (select 1 from public.profile_academic_data where profile_id = pg_temp.fixture('student')),
  'other student cannot read private project or academic data'
);
select pg_temp.expect_error(
  $$select pg_temp.test_save_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                       'Sem acesso', 'Descrição fictícia', 'Objetivos fictícios')$$,
  '42501', 'other student cannot edit the project'
);
select pg_temp.expect_error(
  $$insert into public.project_members (project_id, profile_id, can_edit)
    values (pg_temp.fixture('project'), auth.uid(), true)$$,
  '42501', 'student cannot grant themselves membership'
);
select pg_temp.expect_error(
  $$update public.project_versions set status = 'approved' where id = pg_temp.fixture('version')$$,
  '42501', 'direct status changes are denied'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select public.set_project_member(pg_temp.fixture('project'), pg_temp.fixture('other'));
select set_config('request.jwt.claim.sub', pg_temp.fixture('other')::text, true);
select pg_temp.check_that(
  exists (select 1 from public.projects where id = pg_temp.fixture('project')),
  'an authorized member without edit rights can read the project'
);
select pg_temp.expect_error(
  $$select pg_temp.test_save_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                       'Sem acesso', 'Descrição fictícia', 'Objetivos fictícios')$$,
  '42501', 'read-only member cannot edit the project'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select public.set_project_member(pg_temp.fixture('project'), pg_temp.fixture('other'), true);
select set_config('request.jwt.claim.sub', pg_temp.fixture('other')::text, true);
select pg_temp.test_save_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                   'Primeira versão', 'Descrição de outro membro autorizado', 'Objetivos fictícios');

select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select set_config('uce.test_token', pg_temp.test_submit_version(
  pg_temp.fixture('project'), pg_temp.fixture('version')
)::text, true);
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select pg_temp.expect_error(
  $$select public.set_project_member(pg_temp.fixture('project'), pg_temp.fixture('other'), remove_member => true)$$,
  '23514', 'roster is locked during review'
);
select pg_temp.expect_error(
  $$select * from public.search_project_students(pg_temp.fixture('project'), 'Conta')$$,
  '42501', 'candidate lookup is locked during review'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select pg_temp.expect_error(
  $$select pg_temp.test_save_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                       'Em análise', 'Descrição fictícia', 'Objetivos fictícios')$$,
  '23514', 'submitted versions cannot be edited'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('unassigned')::text, true);
select pg_temp.expect_error(
  $$select public.review_project_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                         pg_temp.fixture('token'), true)$$,
  '42501', 'unassigned professor cannot approve'
);

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.expect_error(
  $$select * from public.search_project_students(pg_temp.fixture('project'), 'Conta')$$,
  '42501', 'anonymous cannot call the project candidate lookup'
);
select pg_temp.check_that(
  not exists (select 1 from public.published_projects where id = pg_temp.fixture('project'))
  and not exists (select 1 from public.published_project_assets where project_id = pg_temp.fixture('project')),
  'anonymous visitor cannot see pending project or assets'
);
select pg_temp.expect_error($$select * from public.project_versions$$, '42501', 'anonymous private version read denied');
select pg_temp.expect_error(
  $$select public.receive_proposal('topic_suggestion', 'Sugestão', 'Descrição fictícia')$$,
  '42501', 'anonymous direct form RPC denied'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select public.review_project_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                     pg_temp.fixture('token'), false, 'Esclarecer a metodologia');
select pg_temp.check_that(
  (select status = 'changes_requested' from public.project_versions where id = pg_temp.fixture('version')),
  'review can request changes'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select pg_temp.test_save_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                   'Primeira versão', 'Descrição revisada', 'Objetivos fictícios', 'Metodologia fictícia');
select set_config('uce.test_new_token', pg_temp.test_submit_version(
  pg_temp.fixture('project'), pg_temp.fixture('version')
)::text, true);
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select pg_temp.expect_error(
  $$select public.review_project_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                         pg_temp.fixture('token'), true)$$,
  '23514', 'stale review token denied after resubmission'
);
select public.review_project_version(pg_temp.fixture('project'), pg_temp.fixture('version'),
                                     pg_temp.fixture('new_token'), true);

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('uce.test_catalog_professor', professor_catalog_id::text, true)
from public.published_projects where id = pg_temp.fixture('project');
select pg_temp.check_that(
  (select professor_name = 'Conta fictícia professor'
    and student_names = array['Conta fictícia other', 'Conta fictícia student']
    and professor_catalog_id <> pg_temp.fixture('professor')
    and target_audience = 'Comunidade fictícia' and activities = 'Oficinas'
    and partners = 'Parceiro fictício' and project_stage = 'Em andamento'
    and starts_on = '2026-08-10' and ends_on = '2026-12-18'
   from public.published_projects
   where id = pg_temp.fixture('project') and professor_catalog_id = pg_temp.fixture('catalog_professor')),
  'public catalog filters by an opaque professor identifier and exposes approved names and optional fields'
);
select pg_temp.check_that(
  (select created_at is not null and search_text ilike '%UCE I%' and search_text ilike '%Objetivos fictícios%'
   from public.published_projects where id = pg_temp.fixture('project'))
  and exists (select 1 from public.published_project_professors where professor_catalog_id = pg_temp.fixture('catalog_professor')),
  'public catalog exposes registration date, approved search content and professor facet'
);
select pg_temp.expect_error(
  $$select enrollment_number from public.profile_academic_data$$, '42501', 'anonymous cannot read academic records'
);
select pg_temp.expect_error(
  $$select enrollment_number from public.published_projects$$, '42703', 'catalog has no enrollment column'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select set_config('uce.test_revision', public.open_project_revision(pg_temp.fixture('project'))::text, true);
select pg_temp.check_that(
  (select count(*) = 2 and bool_or(storage_path = current_setting('uce.test_original_object'))
    and bool_or(external_url = 'https://example.invalid/publicacao')
   from public.project_assets where version_id = pg_temp.fixture('revision'))
  and (select target_audience = 'Comunidade fictícia' from public.project_versions where id = pg_temp.fixture('revision')),
  'opening a revision copies optional content, file references, and links'
);
select pg_temp.test_save_version(pg_temp.fixture('project'), pg_temp.fixture('revision'),
                                   'Segunda versão', 'Descrição ainda privada', 'Objetivos fictícios');
select pg_temp.expect_error(
  $$select public.add_project_asset(pg_temp.fixture('project'), pg_temp.fixture('revision'),
      'document', 'Caminho antigo', null, current_setting('uce.test_original_object'))$$,
  '42501', 'asset registration cannot reuse another version path'
);
set local role service_role;
select set_config('uce.test_operation', public.prepare_material_upload(
  pg_temp.fixture('student'), pg_temp.fixture('project'), pg_temp.fixture('revision'),
  'application/pdf', 100, 'Documento em revisão')::text, true);
select set_config('uce.test_object', pg_temp.fixture('revision')::text || '/' || pg_temp.fixture('operation')::text, true);
select pg_temp.store_material(pg_temp.fixture('revision'), pg_temp.fixture('operation'), 'application/pdf', 100);
select public.complete_material_upload(pg_temp.fixture('student'), pg_temp.fixture('operation'));
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select public.set_project_member(pg_temp.fixture('project'), pg_temp.fixture('other'), remove_member => true);
select public.assign_responsible_professor(pg_temp.fixture('project'), pg_temp.fixture('unassigned'));
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
update public.profiles set display_name = 'Nome fictício atualizado' where id = auth.uid();
select set_config('uce.test_revision_token', pg_temp.test_submit_version(
  pg_temp.fixture('project'), pg_temp.fixture('revision')
)::text, true);
select set_config('storage.operation', 'storage.object.get_authenticated', true);
select pg_temp.check_that(
  exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'authorized editor can download private material'
);
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', pg_temp.fixture('student'), 'role', 'authenticated'
)::text, true);
select pg_temp.check_that(
  auth.uid() = pg_temp.fixture('student')
  and exists (select 1 from public.project_assets where storage_path = current_setting('uce.test_object'))
  and exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'authorized editor can read the private association and object with JSON claims only'
);
select set_config('storage.operation', 'storage.object.get_authenticated_info', true);
select pg_temp.check_that(
  exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'authorized editor can read private object info with JSON claims only'
);
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select set_config('storage.operation', 'object.get_authenticated', true);
select pg_temp.check_that(
  storage.allow_only_operation('storage.object.get_authenticated')
  and exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'operation prefixes are equivalent and the project administrator can download'
);
select set_config('storage.operation', 'object.get_authenticated_info', true);
select pg_temp.check_that(
  exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'project administrator can read private object info without the storage prefix'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
do $$
declare attempted_operation text;
begin
  foreach attempted_operation in array array[
    '', 'storage.object.list', 'storage.object.list_v2', 'storage.object.sign_many',
    'storage.object.head_authenticated_info', 'storage.render.image_authenticated'
  ] loop
    perform set_config('storage.operation', attempted_operation, true);
    perform pg_temp.check_that(
      not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
      'select policy rejects ' || coalesce(nullif(attempted_operation, ''), 'an unset Storage operation')
    );
  end loop;
end;
$$;
select set_config('storage.operation', 'storage.object.sign', true);
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'editor cannot create a shareable signed URL'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('other')::text, true);
select set_config('storage.operation', 'storage.object.get_authenticated', true);
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object'))
  and not exists (select 1 from public.project_assets where version_id = pg_temp.fixture('revision')),
  'removed participant cannot access pending assets'
);
select set_config('storage.operation', 'storage.object.get_authenticated_info', true);
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'removed participant cannot read private object info'
);

-- Verify that an unrelated permissive policy cannot bypass the UCE restrictions.
reset role;
create policy test_broad_storage_read on storage.objects for select to anon, authenticated using (true);
set local role authenticated;
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'restrictive user policy denies private info even with another permissive policy'
);
set local role anon;
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'restrictive visitor policy denies private info even with another permissive policy'
);
select set_config('storage.operation', 'storage.object.list', true);
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_original_object')),
  'restrictive visitor policy denies listing published files even with another permissive policy'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select set_config('storage.operation', 'storage.object.sign', true);
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'restrictive user policy denies signing for the editor even with another permissive policy'
);
reset role;
drop policy test_broad_storage_read on storage.objects;

set local role service_role;
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.expect_error(
  $$select public.receive_proposal('topic_suggestion', 'Contato inválido', 'Descrição fictícia', null, 'inválido')$$,
  '23514', 'invalid contact aborts proposal ingress'
);
select set_config('uce.test_comment', public.receive_comment(pg_temp.fixture('project'), 'Visitante fictício', 'Comentário fictício')::text, true);
select set_config('uce.test_proposal', public.receive_proposal(
  'topic_suggestion', 'Proposta fictícia', 'Descrição pública fictícia', 'Contato fictício', 'contato@example.invalid'
)::text, true);
select set_config('uce.test_pending_proposal', public.receive_proposal(
  'project_service_request', 'Solicitação fictícia', 'Descrição pendente'
)::text, true);

set local role anon;
select set_config('storage.operation', 'storage.object.get_authenticated', true);
select pg_temp.check_that(
  (select title = 'Primeira versão' and version_id = pg_temp.fixture('version')
   from public.published_projects where id = pg_temp.fixture('project'))
  and (select count(*) = 2 and bool_and(version_id = pg_temp.fixture('version'))
       from public.published_project_assets where project_id = pg_temp.fixture('project')),
  'published content and assets remain unchanged during revision'
);
select pg_temp.check_that(
  (select professor_catalog_id = pg_temp.fixture('catalog_professor') and professor_name = 'Conta fictícia professor'
    and student_names = array['Conta fictícia other', 'Conta fictícia student']
   from public.published_projects where id = pg_temp.fixture('project')),
  'published professor, roster, and names remain frozen during review'
);
select pg_temp.check_that(
  (select search_text not ilike '%Descrição ainda privada%'
   from public.published_projects where id = pg_temp.fixture('project')),
  'catalog search does not include the pending revision'
);
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'anonymous visitor cannot download pending material'
);
select pg_temp.check_that(
  exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_original_object')),
  'anonymous visitor retains the published download while a revision is in review'
);
select set_config('storage.operation', 'object.get_authenticated_info', true);
select pg_temp.check_that(
  not exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object'))
  and exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_original_object')),
  'anonymous visitor sees only the published object info while a revision is in review'
);
select set_config('storage.operation', 'storage.object.get_authenticated', true);
select pg_temp.check_that(
  not exists (select 1 from public.approved_proposals where id = pg_temp.fixture('proposal'))
  and not exists (select 1 from public.published_project_comments where id = pg_temp.fixture('comment')),
  'anonymous visitor cannot see pending comment or proposal'
);
select pg_temp.expect_error($$select * from public.proposal_contacts$$, '42501', 'anonymous cannot read private contacts');

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select pg_temp.expect_error(
  $$select public.moderate_comment(pg_temp.fixture('comment'), true)$$, '42501', 'unassigned professor cannot moderate comment'
);
select pg_temp.expect_error(
  $$select public.moderate_proposal(pg_temp.fixture('proposal'), true)$$, '42501', 'professor cannot moderate proposal'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('unassigned')::text, true);
select public.moderate_comment(pg_temp.fixture('comment'), true);
select public.review_project_version(pg_temp.fixture('project'), pg_temp.fixture('revision'),
                                     pg_temp.fixture('revision_token'), true);
select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select public.moderate_proposal(pg_temp.fixture('proposal'), true);
select pg_temp.check_that(
  (select contact_email = 'contato@example.invalid' from public.proposal_contacts where proposal_id = pg_temp.fixture('proposal')),
  'administrator can consult private contact'
);

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.check_that(
  (select title = 'Segunda versão' from public.published_projects where id = pg_temp.fixture('project'))
  and exists (select 1 from public.published_project_comments where id = pg_temp.fixture('comment'))
  and (select development_stage = 'available' from public.approved_proposals where id = pg_temp.fixture('proposal'))
  and not exists (select 1 from public.approved_proposals where id = pg_temp.fixture('pending_proposal')),
  'only reviewed replacement, moderated comment, and approved proposal become public'
);
select pg_temp.check_that(
  exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_object')),
  'published material can be downloaded with the visitor role'
);
select pg_temp.check_that(
  (select professor_catalog_id <> pg_temp.fixture('catalog_professor') and professor_name = 'Conta fictícia unassigned'
    and student_names = array['Nome fictício atualizado']
   from public.published_projects where id = pg_temp.fixture('project'))
  and (select count(*) = 3 and bool_or(external_url = 'https://example.invalid/publicacao')
       and bool_or(storage_path = current_setting('uce.test_original_object'))
   from public.published_project_assets where project_id = pg_temp.fixture('project'))
  and exists (select 1 from storage.objects where bucket_id = 'uce-project-materials' and name = current_setting('uce.test_original_object')),
  'approval updates the team and preserves the inherited link and downloadable file'
);
select pg_temp.expect_error(
  $$select contact_email from public.approved_proposals$$, '42703', 'public projection has no contact column'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select pg_temp.check_that(
  not exists (select 1 from public.proposal_contacts where proposal_id = pg_temp.fixture('proposal')),
  'student cannot read private proposal contact'
);
insert into public.interests (proposal_id) values (pg_temp.fixture('proposal'));
select pg_temp.expect_error(
  $$insert into public.interests (proposal_id, profile_id) values (pg_temp.fixture('proposal'), pg_temp.fixture('professor'))$$,
  '42501', 'student cannot register interest for someone else'
);
select pg_temp.expect_error(
  $$insert into public.interests (proposal_id, created_at) values (pg_temp.fixture('proposal'), '2000-01-01T00:00:00Z')$$,
  '42501', 'student cannot set the interest timestamp'
);
select pg_temp.expect_error(
  $$insert into public.interests (proposal_id) values (pg_temp.fixture('proposal'))$$,
  '23505', 'interest cannot be duplicated'
);
select pg_temp.expect_error(
  $$insert into public.interests (proposal_id) values (pg_temp.fixture('pending_proposal'))$$,
  '42501', 'interest requires an approved proposal'
);
select pg_temp.check_that(
  (select count(*) = 1 and bool_and(profile_id = auth.uid()) from public.interests where proposal_id = pg_temp.fixture('proposal')),
  'student sees own interest'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('disabled')::text, true);
select pg_temp.expect_error(
  $$insert into public.interests (proposal_id) values (pg_temp.fixture('proposal'))$$,
  '42501', 'disabled student cannot express interest'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select pg_temp.check_that(
  not exists (select 1 from public.interests where proposal_id = pg_temp.fixture('proposal'))
  and not exists (select 1 from public.proposal_interest_details where proposal_id = pg_temp.fixture('proposal')),
  'professor cannot inspect another user’s interest'
);
select pg_temp.expect_error(
  $$select public.select_proposal(pg_temp.fixture('proposal'), pg_temp.fixture('project'))$$,
  '42501', 'unassigned professor cannot select a proposal for the project'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('unassigned')::text, true);
insert into public.interests (proposal_id) values (pg_temp.fixture('proposal'));
select public.select_proposal(pg_temp.fixture('proposal'), pg_temp.fixture('project'));
select pg_temp.check_that(
  (select development_stage = 'under_evaluation' from public.project_proposal_details
   where proposal_id = pg_temp.fixture('proposal') and project_id = pg_temp.fixture('project'))
  and (select selected_by = auth.uid() from public.proposal_projects
       where proposal_id = pg_temp.fixture('proposal')),
  'selection records its author and makes evaluation visible in the authorized project'
);
select pg_temp.expect_error(
  $$select public.select_proposal(pg_temp.fixture('proposal'), pg_temp.fixture('project'))$$,
  '23514', 'a selected proposal cannot be selected again'
);
select pg_temp.expect_error(
  $$select public.advance_proposal(pg_temp.fixture('proposal'), 'completed')$$,
  '23514', 'proposal stages cannot be skipped'
);
select public.advance_proposal(pg_temp.fixture('proposal'), 'in_development');
select public.advance_proposal(pg_temp.fixture('proposal'), 'completed');
select pg_temp.expect_error(
  $$select public.advance_proposal(pg_temp.fixture('proposal'), 'in_development')$$,
  '23514', 'completed proposals cannot regress'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select pg_temp.expect_error(
  $$select public.advance_proposal(pg_temp.fixture('proposal'), 'in_development')$$,
  '42501', 'unassigned professor cannot advance a proposal'
);
select pg_temp.check_that(
  not exists (select 1 from public.project_proposal_details where project_id = pg_temp.fixture('project')),
  'unassigned professor cannot read the private project proposal view'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select pg_temp.check_that(
  (select count(*) = 2 from public.interests where proposal_id = pg_temp.fixture('proposal'))
  and (select development_stage = 'completed' from public.approved_proposals where id = pg_temp.fixture('proposal')),
  'admin sees all interests and proposal has completed its workflow'
);
select public.set_project_member(pg_temp.fixture('project'), pg_temp.fixture('other'), true);
select public.set_account_access(pg_temp.fixture('other'), 'student', 'disabled');
select set_config('request.jwt.claim.sub', pg_temp.fixture('other')::text, true);
select pg_temp.check_that(
  not exists (select 1 from public.projects where id = pg_temp.fixture('project')),
  'disabled member loses private project access despite retaining membership'
);
select pg_temp.expect_error(
  $$select public.open_project_revision(pg_temp.fixture('project'))$$,
  '42501', 'disabled editor cannot open a new version'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select set_config('uce.test_text_revision', public.open_project_revision(pg_temp.fixture('project'))::text, true);
select pg_temp.test_save_version(pg_temp.fixture('project'), pg_temp.fixture('text_revision'),
  'Revisão apenas textual', 'Descrição atualizada', 'Objetivos fictícios');
select set_config('uce.test_text_token', pg_temp.test_submit_version(
  pg_temp.fixture('project'), pg_temp.fixture('text_revision')
)::text, true);
select set_config('request.jwt.claim.sub', pg_temp.fixture('unassigned')::text, true);
select public.review_project_version(pg_temp.fixture('project'), pg_temp.fixture('text_revision'),
  pg_temp.fixture('text_token'), true);
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.check_that(
  (select count(*) = 3 and bool_and(version_id = pg_temp.fixture('text_revision'))
    and bool_or(storage_path = current_setting('uce.test_original_object'))
    and bool_or(storage_path = current_setting('uce.test_object'))
    and bool_or(external_url = 'https://example.invalid/publicacao')
   from public.published_project_assets where project_id = pg_temp.fixture('project')),
  'a text-only publication keeps both files and the link across successive revisions'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select set_config('uce.test_later_revision', public.open_project_revision(pg_temp.fixture('project'))::text, true);
select public.remove_project_asset(pg_temp.fixture('project'), pg_temp.fixture('later_revision'), id)
from public.project_assets
where version_id = pg_temp.fixture('later_revision') and storage_path = current_setting('uce.test_original_object');
select pg_temp.check_that(
  not exists (select 1 from public.project_assets
    where version_id = pg_temp.fixture('later_revision') and storage_path = current_setting('uce.test_original_object'))
  and exists (select 1 from public.published_project_assets
    where project_id = pg_temp.fixture('project') and storage_path = current_setting('uce.test_original_object')),
  'removing the inherited asset from a later draft leaves the published association untouched'
);

select pg_temp.check_that(
  (select count(*) = 3 from public.read_project_team(pg_temp.fixture('project'))),
  'student reads linked roster and responsible professor'
);
select pg_temp.expect_error(
  $$select public.save_academic_term('TESTE', '2026-01-01', '2026-06-01')$$,
  '42501', 'student cannot create an academic term'
);
select pg_temp.expect_error(
  $$select public.save_project_work(pg_temp.fixture('project'), pg_temp.fixture('later_revision'),
    '2000-01-01', 'Obsoleto', '', '', '', '', '', '', '', '')$$,
  '40001', 'stale draft save cannot overwrite newer content'
);
select pg_temp.expect_error(
  $$select public.save_project_work(pg_temp.fixture('project'), pg_temp.fixture('later_revision'),
    (select updated_at from public.project_versions where id = pg_temp.fixture('later_revision')),
    'Gravação parcial', '', '', '', '', '', '', '', '', submit_for_review => true)$$,
  '23514', 'invalid submission rolls back the complete save'
);
select pg_temp.check_that(
  (select title = 'Revisão apenas textual' and status = 'draft'
    from public.project_versions where id = pg_temp.fixture('later_revision')),
  'draft retains original title after failed submission'
);
select public.save_project_work(pg_temp.fixture('project'), pg_temp.fixture('later_revision'),
  (select updated_at from public.project_versions where id = pg_temp.fixture('later_revision')),
  'Atualização da etapa 06', 'Descrição', 'Objetivos', '', '', 'Comunidade', '', '', '', submit_for_review => true);
select set_config('uce.test_atomic_token', review_token::text, true)
from public.project_versions where id = pg_temp.fixture('later_revision');
select pg_temp.expect_error(
  $$select public.save_project_work(pg_temp.fixture('project'), pg_temp.fixture('later_revision'),
    (select updated_at from public.project_versions where id = pg_temp.fixture('later_revision')),
    'Reenvio duplicado', 'Descrição', 'Objetivos', '', '', '', '', '', '', submit_for_review => true)$$,
  '23514', 'duplicate submission is rejected while under review'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select pg_temp.check_that(
  not exists (select 1 from public.read_project_team(pg_temp.fixture('project'))),
  'unassigned professor cannot read linked roster'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select pg_temp.expect_error(
  $$select public.save_academic_term('PERIODO-INVALIDO', '2026-06-01', '2026-01-01')$$,
  '23514', 'invalid term dates are rejected'
);
select set_config('uce.test_managed_term', public.save_academic_term(
  'QA-' || left(gen_random_uuid()::text, 12), '2026-01-01', '2026-06-01'
)::text, true);
select public.save_academic_term('QA-' || left(pg_temp.fixture('managed_term')::text, 12),
  '2026-02-01', '2026-07-01', pg_temp.fixture('managed_term'));
select pg_temp.check_that(
  (select starts_on = '2026-02-01' and ends_on = '2026-07-01' from public.academic_terms where id = pg_temp.fixture('managed_term')),
  'administrator can create and update a term'
);
select pg_temp.expect_error(
  $$delete from public.academic_terms where id = pg_temp.fixture('term')$$,
  '42501', 'administrator cannot directly delete linked terms'
);
select public.review_project_version(pg_temp.fixture('project'), pg_temp.fixture('later_revision'), pg_temp.fixture('atomic_token'), true);
set local role anon;
select pg_temp.check_that(
  (select title = 'Atualização da etapa 06' and target_audience = 'Comunidade'
    from public.published_projects where id = pg_temp.fixture('project')),
  'administrator publishes the atomically submitted revision'
);
select pg_temp.expect_error(
  $$select * from public.read_project_team(pg_temp.fixture('project'))$$,
  '42501', 'anonymous cannot execute private roster projection'
);

select pg_temp.expect_error(
  $$select public.ingest_public_comment(pg_temp.fixture('project'), 'Visitante', 'Texto')$$,
  '42501', 'anonymous cannot bypass the Edge ingress'
);
select pg_temp.expect_error(
  $$select public.receive_comment(pg_temp.fixture('project'), 'Visitante', 'Texto')$$,
  '42501', 'anonymous cannot call direct comment receipt'
);
set local role service_role;
select pg_temp.check_that(public.ingest_public_comment(gen_random_uuid(), 'Visitante', 'Texto') = 'unavailable',
  'ingress refuses a project outside the public catalogue');
select pg_temp.check_that(public.ingest_public_comment(pg_temp.fixture('project'), 'Visitante teste de ingresso', '<script>alert(1)</script>') = 'accepted',
  'ingress admits valid visitor text for moderation');
reset role;
select set_config('uce.test_ingress_comment', id::text, true) from public.comments
where project_id = pg_temp.fixture('project') and author_name = 'Visitante teste de ingresso';
select pg_temp.check_that(
  (select moderation_status = 'pending' from public.comments where id = pg_temp.fixture('ingress_comment'))
  and not exists (select 1 from public.published_project_comments where id = pg_temp.fixture('ingress_comment')),
  'new comment is pending and outside the public view'
);
insert into uce_private.public_ingress_windows (scope, window_start, attempts)
values ('comment:project:' || pg_temp.fixture('project'), 'infinity', 5)
on conflict (scope) do update set attempts = excluded.attempts, window_start = excluded.window_start;
set local role service_role;
select pg_temp.check_that(public.ingest_public_comment(pg_temp.fixture('project'), 'Visitante', 'Excesso') = 'rate_limited',
  'persistent project quota refuses additional comments');
reset role;
insert into uce_private.public_ingress_windows (scope, window_start, attempts)
values ('comment:global', 'infinity', 60)
on conflict (scope) do update set attempts = excluded.attempts, window_start = excluded.window_start;
set local role service_role;
select pg_temp.check_that(public.ingest_public_comment(pg_temp.fixture('project'), 'Visitante', 'Excesso global') = 'rate_limited',
  'persistent global quota refuses additional comments');
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select public.moderate_comment(pg_temp.fixture('ingress_comment'), false);
select pg_temp.check_that(
  (select moderation_status = 'rejected' from public.comments where id = pg_temp.fixture('ingress_comment')),
  'administrator can reject a pending comment'
);
set local role anon;
select pg_temp.check_that(
  not exists (select 1 from public.published_project_comments where id = pg_temp.fixture('ingress_comment')),
  'rejected comment stays private'
);

set local role anon;
select pg_temp.expect_error(
  $$select public.ingest_public_proposal('topic_suggestion', 'Tema', 'Descrição')$$,
  '42501', 'anonymous cannot call protected proposal ingress'
);
set local role service_role;
select pg_temp.check_that(
  public.ingest_public_proposal('topic_suggestion', 'Tema etapa 08', repeat('😀', 12000)) = 'accepted',
  'proposal ingress accepts Unicode at the database limit without contacts'
);
select pg_temp.check_that(
  public.ingest_public_proposal('project_service_request', 'Serviço etapa 08', 'Descrição fictícia', 'Contato de teste', 'stub@example.invalid') = 'accepted',
  'proposal ingress accepts a service request with optional contacts'
);
reset role;
select set_config('uce.test_stage8_theme', (select id::text from public.proposals where title = 'Tema etapa 08'), true);
select set_config('uce.test_stage8_service', (select id::text from public.proposals where title = 'Serviço etapa 08'), true);
select pg_temp.check_that(
  (select moderation_status = 'pending' and development_stage = 'available' and char_length(description) = 12000
   from public.proposals where id = pg_temp.fixture('stage8_theme'))
  and not exists (select 1 from public.proposal_contacts where proposal_id = pg_temp.fixture('stage8_theme')),
  'anonymous proposal without contact starts pending and creates no private record'
);
insert into uce_private.public_ingress_windows (scope, window_start, attempts)
values ('proposal:global', 'infinity', 11)
on conflict (scope) do update set attempts = excluded.attempts, window_start = excluded.window_start;
set local role service_role;
select pg_temp.check_that(
  public.ingest_public_proposal('topic_suggestion', 'Último envio da cota', 'Descrição fictícia') = 'accepted',
  'proposal ingress consumes the final slot of the persisted quota'
);
select pg_temp.check_that(
  public.ingest_public_proposal('topic_suggestion', 'Envio sobre a cota', 'Descrição fictícia') = 'rate_limited',
  'proposal quota refuses additional submissions'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('professor')::text, true);
select pg_temp.check_that(
  not exists (select 1 from public.proposal_contacts where proposal_id = pg_temp.fixture('stage8_service')),
  'professor cannot read contacts sent through protected ingress'
);
select pg_temp.expect_error(
  $$select public.moderate_proposal(pg_temp.fixture('stage8_service'), false)$$,
  '42501', 'professor cannot reject a proposal'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select pg_temp.expect_error(
  $$select public.ingest_public_proposal('topic_suggestion', 'Tema', 'Descrição')$$,
  '42501', 'student cannot call protected proposal ingress'
);
select pg_temp.expect_error(
  $$select public.moderate_proposal(pg_temp.fixture('stage8_theme'), true)$$,
  '42501', 'student cannot approve a proposal'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select pg_temp.check_that(
  (select contact_name = 'Contato de teste' and contact_email = 'stub@example.invalid'
   from public.proposal_contacts where proposal_id = pg_temp.fixture('stage8_service')),
  'administrator reads submitted contact from the private table'
);
select public.moderate_proposal(pg_temp.fixture('stage8_service'), false);
select public.moderate_proposal(pg_temp.fixture('stage8_theme'), true);
set local role anon;
select pg_temp.check_that(
  exists (select 1 from public.approved_proposals where id = pg_temp.fixture('stage8_theme'))
  and not exists (select 1 from public.approved_proposals where id = pg_temp.fixture('stage8_service')),
  'public mural includes approved proposal and excludes rejected proposal'
);

select pg_temp.expect_error(
  $$select * from public.proposal_interest_details$$,
  '42501', 'anonymous cannot read the private interest view'
);
select pg_temp.expect_error(
  $$insert into public.interests (proposal_id) values (pg_temp.fixture('proposal'))$$,
  '42501', 'anonymous cannot register interest'
);
select pg_temp.check_that(
  (select project_id = pg_temp.fixture('project') from public.published_proposal_projects
   where proposal_id = pg_temp.fixture('proposal')),
  'anonymous can see a public proposal linked to a published project'
);
select pg_temp.expect_error(
  $$select selected_by from public.published_proposal_projects$$,
  '42703', 'public link view does not expose selection author'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('pending')::text, true);
select pg_temp.expect_error(
  $$insert into public.interests (proposal_id) values (pg_temp.fixture('stage8_theme'))$$,
  '42501', 'pending account cannot register interest'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select pg_temp.expect_error(
  $$select public.select_proposal(pg_temp.fixture('stage8_theme'), pg_temp.fixture('second_project'))$$,
  '42501', 'student cannot select a proposal'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture('admin')::text, true);
select pg_temp.check_that(
  (select count(*) = 2 and bool_and(created_at is not null and display_name is not null)
   from public.proposal_interest_details where proposal_id = pg_temp.fixture('proposal')),
  'administrator reads interest participants and dates'
);
select pg_temp.expect_error(
  $$select public.advance_proposal(pg_temp.fixture('stage8_theme'), 'completed')$$,
  '42501', 'administrator cannot advance an unlinked proposal directly'
);
select public.select_proposal(pg_temp.fixture('stage8_theme'), pg_temp.fixture('second_project'));
select pg_temp.check_that(
  (select development_stage = 'under_evaluation' from public.project_proposal_details
   where proposal_id = pg_temp.fixture('stage8_theme'))
  and not exists (select 1 from public.interests where proposal_id = pg_temp.fixture('stage8_theme')),
  'administrator can select a proposal for a draft project without prior interest'
);
set local role anon;
select pg_temp.check_that(
  not exists (select 1 from public.published_proposal_projects where proposal_id = pg_temp.fixture('stage8_theme')),
  'draft project link stays private even when its proposal is public'
);
reset role;

select pg_temp.check_that(
  (select file_size_limit = 5242880 and not public from storage.buckets where id = 'uce-project-materials'),
  'material bucket remains private and accepts at most 5242880 bytes'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select set_config('uce.test_material_revision', public.open_project_revision(pg_temp.fixture('project'))::text, true);
select set_config('uce.test_material_replaced', id::text, true) from public.project_assets
where version_id = pg_temp.fixture('material_revision') and storage_path = current_setting('uce.test_object');
select pg_temp.expect_error(
  $$select public.prepare_material_upload(auth.uid(), pg_temp.fixture('project'), pg_temp.fixture('material_revision'),
    'image/png', 1024, 'Arquivo sem mediação')$$, '42501', 'browser cannot directly prepare verified uploads'
);
select pg_temp.expect_error(
  $$select public.complete_material_upload(auth.uid(), gen_random_uuid())$$,
  '42501', 'browser cannot directly complete verified uploads'
);
set local role service_role;
select pg_temp.expect_error(
  $$select public.prepare_material_upload(pg_temp.fixture('pending'), pg_temp.fixture('project'),
    pg_temp.fixture('material_revision'), 'image/png', 1024, 'Conta pendente')$$,
  '42501', 'pending account cannot prepare an upload'
);
select pg_temp.expect_error(
  $$select public.prepare_material_upload(pg_temp.fixture('disabled'), pg_temp.fixture('project'),
    pg_temp.fixture('material_revision'), 'image/png', 1024, 'Conta desativada')$$,
  '42501', 'disabled account cannot prepare an upload'
);
select pg_temp.expect_error(
  $$select public.prepare_material_upload(pg_temp.fixture('professor'), pg_temp.fixture('project'),
    pg_temp.fixture('material_revision'), 'image/png', 1024, 'Outro participante')$$,
  '42501', 'non-editor cannot prepare an upload'
);
select pg_temp.expect_error(
  $$select public.prepare_material_upload(pg_temp.fixture('student'), pg_temp.fixture('project'),
    pg_temp.fixture('material_revision'), 'image/png', 5242881, 'Acima do limite')$$,
  '23514', 'database rejects an upload above exactly five MiB'
);
select pg_temp.expect_error(
  $$select public.prepare_material_upload(pg_temp.fixture('student'), pg_temp.fixture('second_project'),
    pg_temp.fixture('material_revision'), 'image/png', 1024, 'Versão de outro projeto')$$,
  '23514', 'upload cannot target a version from another project'
);
select set_config('uce.test_replace_upload', public.prepare_material_upload(
  pg_temp.fixture('student'), pg_temp.fixture('project'), pg_temp.fixture('material_revision'),
  'image/png', 5242880, 'Imagem substituta', pg_temp.fixture('material_replaced'))::text, true);
select pg_temp.expect_error(
  $$select public.complete_material_upload(pg_temp.fixture('other'), pg_temp.fixture('replace_upload'))$$,
  '42501', 'only the verified upload owner can complete the association'
);
select pg_temp.expect_error(
  $$select public.complete_material_upload(pg_temp.fixture('student'), pg_temp.fixture('replace_upload'))$$,
  '23514', 'association refuses completion until the reserved object exists'
);
select pg_temp.store_material(pg_temp.fixture('material_revision'), pg_temp.fixture('replace_upload'), 'image/png', 5242880);
select set_config('uce.test_replacement_asset', (public.complete_material_upload(
  pg_temp.fixture('student'), pg_temp.fixture('replace_upload'))).id::text, true);
reset role;
select pg_temp.check_that(
  (select kind = 'image' and storage_path = pg_temp.fixture('material_revision')::text || '/' || pg_temp.fixture('replace_upload')::text
   from public.project_assets where id = pg_temp.fixture('replacement_asset'))
  and not exists (select 1 from public.project_assets where id = pg_temp.fixture('material_replaced'))
  and exists (select 1 from storage.objects where name = current_setting('uce.test_object')),
  'replacement creates an immutable object and removes only the working association'
);
set local role anon;
select pg_temp.check_that(
  exists (select 1 from public.published_project_assets where storage_path = current_setting('uce.test_object'))
  and not exists (select 1 from public.published_project_assets where id = pg_temp.fixture('replacement_asset')),
  'replacement remains private until approval'
);

set local role service_role;
select set_config('uce.test_revoked_upload', public.prepare_material_upload(
  pg_temp.fixture('student'), pg_temp.fixture('project'), pg_temp.fixture('material_revision'),
  'application/pdf', 5242879, 'Operação revogada')::text, true);
select pg_temp.store_material(pg_temp.fixture('material_revision'), pg_temp.fixture('revoked_upload'), 'application/pdf', 5242879);
reset role;
update public.profiles set status = 'disabled' where id = pg_temp.fixture('student');
set local role service_role;
select pg_temp.expect_error(
  $$select public.complete_material_upload(pg_temp.fixture('student'), pg_temp.fixture('revoked_upload'))$$,
  '42501', 'commit rechecks account permissions after Storage has accepted bytes'
);
reset role;
update public.profiles set status = 'approved' where id = pg_temp.fixture('student');
select pg_temp.check_that(
  exists (select 1 from storage.objects where name = pg_temp.fixture('material_revision')::text || '/' || pg_temp.fixture('revoked_upload')::text)
  and not exists (select 1 from public.project_assets where storage_path = pg_temp.fixture('material_revision')::text || '/' || pg_temp.fixture('revoked_upload')::text),
  'failed association leaves an unlinked object for reconciliation'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('student')::text, true);
select pg_temp.expect_error(
  $$select public.add_project_asset(pg_temp.fixture('project'), pg_temp.fixture('material_revision'),
    'document', 'Objeto existente na versão', null,
    pg_temp.fixture('material_revision')::text || '/' || pg_temp.fixture('revoked_upload')::text)$$,
  '42501', 'browser cannot attach even an existing object within the working version path'
);
select set_config('uce.test_material_token', pg_temp.test_submit_version(
  pg_temp.fixture('project'), pg_temp.fixture('material_revision'))::text, true);
set local role service_role;
select pg_temp.expect_error(
  $$select public.prepare_material_upload(pg_temp.fixture('student'), pg_temp.fixture('project'),
    pg_temp.fixture('material_revision'), 'image/png', 1024, 'Versão em avaliação')$$,
  '23514', 'upload cannot start in a version under review'
);
select pg_temp.expect_error(
  $$select public.complete_material_upload(pg_temp.fixture('student'), pg_temp.fixture('revoked_upload'))$$,
  '23514', 'commit cannot associate a file once the version enters review'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.fixture('unassigned')::text, true);
select set_config('storage.operation', 'storage.object.get_authenticated', true);
select pg_temp.check_that(
  exists (select 1 from storage.objects where name = pg_temp.fixture('material_revision')::text || '/' || pg_temp.fixture('replace_upload')::text),
  'responsible professor can download the pending replacement for review'
);
select set_config('storage.operation', 'object.get_authenticated_info', true);
select pg_temp.check_that(
  exists (select 1 from storage.objects where name = pg_temp.fixture('material_revision')::text || '/' || pg_temp.fixture('replace_upload')::text),
  'responsible professor can read pending replacement info for review'
);
select public.review_project_version(pg_temp.fixture('project'), pg_temp.fixture('material_revision'),
  pg_temp.fixture('material_token'), true);
set local role anon;
select pg_temp.check_that(
  exists (select 1 from storage.objects where name = pg_temp.fixture('material_revision')::text || '/' || pg_temp.fixture('replace_upload')::text)
  and not exists (select 1 from storage.objects where name = current_setting('uce.test_object')),
  'approval exposes replacement info and hides the old path from anonymous access'
);
select set_config('storage.operation', 'storage.object.get_authenticated', true);
select pg_temp.check_that(
  exists (select 1 from public.published_project_assets where id = pg_temp.fixture('replacement_asset'))
  and exists (select 1 from storage.objects where name = pg_temp.fixture('material_revision')::text || '/' || pg_temp.fixture('replace_upload')::text)
  and not exists (select 1 from storage.objects where name = current_setting('uce.test_object')),
  'approval exposes replacement download and hides the old path from anonymous access'
);
reset role;
insert into uce_private.public_ingress_windows (scope, window_start, attempts)
values ('material:actor:' || pg_temp.fixture('student')::text, 'infinity', 6)
on conflict (scope) do update set window_start = excluded.window_start, attempts = excluded.attempts;
set local role service_role;
select pg_temp.expect_error(
  $$select public.prepare_material_upload(pg_temp.fixture('student'), pg_temp.fixture('second_project'),
    (select working_version_id from public.projects where id = pg_temp.fixture('second_project')), 'image/png', 1024, 'Excesso')$$,
  '42501', 'trusted upload role cannot read private projects with direct table access'
);
reset role;
select set_config('uce.test_quota_version', working_version_id::text, true)
from public.projects where id = pg_temp.fixture('second_project');
set local role service_role;
select pg_temp.expect_error(
  $$select public.prepare_material_upload(pg_temp.fixture('student'), pg_temp.fixture('second_project'),
    pg_temp.fixture('quota_version'), 'image/png', 1024, 'Excesso')$$,
  'PT429', 'persistent per-editor quota rejects uploads across projects'
);
reset role;
rollback;
