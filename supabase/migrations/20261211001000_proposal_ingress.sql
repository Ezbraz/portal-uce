create function public.ingest_public_proposal(
  proposal_type public.proposal_kind, proposal_title text, proposal_description text,
  visitor_name text default null, visitor_email text default null
)
returns text language plpgsql security definer set search_path = ''
as $$
begin
  if uce_private.take_ingress_slot('proposal:global', 12) is not true then
    return 'rate_limited';
  end if;
  perform public.receive_proposal(proposal_type, proposal_title, proposal_description, visitor_name, visitor_email);
  return 'accepted';
end;
$$;

revoke all on function public.ingest_public_proposal(public.proposal_kind, text, text, text, text)
from public, anon, authenticated, service_role;
grant execute on function public.ingest_public_proposal(public.proposal_kind, text, text, text, text)
to service_role;
