-- Invoker views inherit the RLS of interests, profiles and proposal_projects.
create view public.proposal_interest_details with (security_invoker = true) as
select i.id, i.proposal_id, i.profile_id, i.created_at, p.title, p.description, p.kind,
       p.development_stage, u.display_name, u.role
from public.interests i
join public.approved_proposals p on p.id = i.proposal_id
left join public.profiles u on u.id = i.profile_id;

create view public.project_proposal_details with (security_invoker = true) as
select link.project_id, link.proposal_id, p.title, p.kind, p.development_stage
from public.proposal_projects link
join public.approved_proposals p on p.id = link.proposal_id;

-- The public view deliberately exposes IDs already visible in the two public projections.
create view public.published_proposal_projects with (security_barrier = true, security_invoker = false) as
select link.proposal_id, link.project_id
from public.proposal_projects link
join public.approved_proposals p on p.id = link.proposal_id
join public.published_projects project on project.id = link.project_id;

revoke all on public.proposal_interest_details, public.project_proposal_details,
  public.published_proposal_projects from public, anon, authenticated, service_role;
grant select on public.proposal_interest_details, public.project_proposal_details to authenticated;
grant select on public.published_proposal_projects to anon, authenticated;
