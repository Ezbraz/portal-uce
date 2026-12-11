-- These two ingress RPCs are for a trusted backend that verifies abuse controls.
-- The browser roles cannot create anonymous content through PostgREST.
create function public.receive_comment(target_project_id uuid, visitor_name text, comment_text text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  comment_id uuid;
begin
  if not exists (select 1 from public.published_projects where id = target_project_id) then
    raise exception 'Project is unavailable for comments' using errcode = '23514';
  end if;
  insert into public.comments (project_id, author_name, body)
  values (target_project_id, btrim(visitor_name), btrim(comment_text))
  returning id into comment_id;
  return comment_id;
end;
$$;

create function public.receive_proposal(
  proposal_type public.proposal_kind, proposal_title text, proposal_description text,
  visitor_name text default null, visitor_email text default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  new_proposal_id uuid;
  clean_name text := nullif(btrim(visitor_name), '');
  clean_email text := nullif(btrim(visitor_email), '');
begin
  insert into public.proposals (kind, title, description)
  values (proposal_type, btrim(proposal_title), btrim(proposal_description))
  returning id into new_proposal_id;
  if clean_name is not null or clean_email is not null then
    insert into public.proposal_contacts (proposal_id, contact_name, contact_email)
    values (new_proposal_id, clean_name, clean_email);
  end if;
  return new_proposal_id;
end;
$$;

create function public.moderate_comment(target_comment_id uuid, approve boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  target_project_id uuid;
begin
  select project_id into target_project_id from public.comments where id = target_comment_id;
  if not found or not uce_private.can_review(target_project_id) then
    raise exception 'Comment moderator permission required' using errcode = '42501';
  end if;
  perform id from public.projects where id = target_project_id for share;
  if not uce_private.can_review(target_project_id) then
    raise exception 'Comment moderator permission required' using errcode = '42501';
  end if;
  if approve is null then
    raise exception 'A moderation decision is required' using errcode = '23514';
  end if;
  update public.comments
  set moderation_status = case when approve then 'approved'::public.moderation_status
                               else 'rejected'::public.moderation_status end,
      moderated_by = auth.uid(), moderated_at = clock_timestamp()
  where id = target_comment_id and moderation_status = 'pending';
  if not found then
    raise exception 'Comment is no longer pending' using errcode = '23514';
  end if;
end;
$$;

create function public.moderate_proposal(target_proposal_id uuid, approve boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not uce_private.is_admin() then
    raise exception 'Proposal moderator permission required' using errcode = '42501';
  end if;
  if approve is null then
    raise exception 'A moderation decision is required' using errcode = '23514';
  end if;
  update public.proposals
  set moderation_status = case when approve then 'approved'::public.moderation_status
                               else 'rejected'::public.moderation_status end,
      moderated_by = auth.uid(), moderated_at = clock_timestamp()
  where id = target_proposal_id and moderation_status = 'pending';
  if not found then
    raise exception 'Proposal is no longer pending' using errcode = '23514';
  end if;
end;
$$;

create function public.select_proposal(target_proposal_id uuid, target_project_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not uce_private.can_review(target_project_id) then
    raise exception 'Project reviewer permission required' using errcode = '42501';
  end if;
  perform id from public.proposals
  where id = target_proposal_id and moderation_status = 'approved' and development_stage = 'available'
  for update;
  if not found then
    raise exception 'An approved and available proposal is required' using errcode = '23514';
  end if;
  perform id from public.projects where id = target_project_id for share;
  if not found or not uce_private.can_review(target_project_id) then
    raise exception 'Project reviewer permission required' using errcode = '42501';
  end if;

  insert into public.proposal_projects (proposal_id, project_id, selected_by)
  values (target_proposal_id, target_project_id, auth.uid());
  update public.proposals set development_stage = 'under_evaluation' where id = target_proposal_id;
end;
$$;

create function public.advance_proposal(target_proposal_id uuid, next_stage public.proposal_stage)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor_role public.account_role := uce_private.active_role();
  current_stage public.proposal_stage;
  linked_project_id uuid;
begin
  if actor_role is null or actor_role not in ('professor', 'admin') then
    raise exception 'Project reviewer permission required' using errcode = '42501';
  end if;
  select development_stage into current_stage from public.proposals
  where id = target_proposal_id and moderation_status = 'approved' for update;
  select project_id into linked_project_id from public.proposal_projects where proposal_id = target_proposal_id;
  perform id from public.projects where id = linked_project_id for share;
  if not found or not uce_private.can_review(linked_project_id) then
    raise exception 'Selected project reviewer permission required' using errcode = '42501';
  end if;
  if not coalesce(
    (current_stage = 'under_evaluation' and next_stage = 'in_development') or
    (current_stage = 'in_development' and next_stage = 'completed'), false
  ) then
    raise exception 'Invalid proposal development transition' using errcode = '23514';
  end if;
  update public.proposals set development_stage = next_stage where id = target_proposal_id;
end;
$$;

revoke all on function
  public.receive_comment(uuid, text, text),
  public.receive_proposal(public.proposal_kind, text, text, text, text),
  public.moderate_comment(uuid, boolean), public.moderate_proposal(uuid, boolean),
  public.select_proposal(uuid, uuid), public.advance_proposal(uuid, public.proposal_stage)
from public, anon, authenticated, service_role;
grant execute on function public.receive_comment(uuid, text, text),
  public.receive_proposal(public.proposal_kind, text, text, text, text) to service_role;
grant execute on function public.moderate_comment(uuid, boolean), public.moderate_proposal(uuid, boolean),
  public.select_proposal(uuid, uuid), public.advance_proposal(uuid, public.proposal_stage) to authenticated;
