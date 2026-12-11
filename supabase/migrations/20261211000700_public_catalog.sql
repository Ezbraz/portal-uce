create or replace view public.published_projects with (security_barrier = true, security_invoker = false) as
select p.id, p.discipline_id, p.academic_term_id, v.id as version_id, v.version_number,
       v.title, v.description, v.objectives, v.methodology, v.results, v.reviewed_at as published_at,
       team.professor_catalog_id, team.professor_name, team.student_names,
       v.target_audience, v.activities, v.partners, v.project_stage, v.starts_on, v.ends_on,
       p.created_at,
       concat_ws(' ', v.title, v.description, v.objectives, d.code, d.name,
                 v.target_audience, v.activities, v.methodology, v.results, v.partners, v.project_stage) as search_text
from public.projects p
join public.project_versions v on v.project_id = p.id and v.id = p.published_version_id
join uce_private.project_team_snapshots team on team.version_id = v.id
join public.disciplines d on d.id = p.discipline_id
where v.status = 'approved';

create view public.published_project_professors with (security_barrier = true, security_invoker = true) as
select distinct on (professor_catalog_id) professor_catalog_id, professor_name
from public.published_projects
order by professor_catalog_id, published_at desc, id;

revoke all on public.published_project_professors from public, anon, authenticated, service_role;
grant select on public.published_project_professors to anon, authenticated;
