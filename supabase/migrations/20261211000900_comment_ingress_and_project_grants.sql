revoke execute on function
  public.save_project_version(uuid, uuid, text, text, text, text, text),
  public.save_project_details(uuid, uuid, text, text, text, text, date, date),
  public.submit_project_version(uuid, uuid)
from public, anon, authenticated, service_role;

create table uce_private.public_ingress_windows (
  scope text primary key,
  window_start timestamptz not null,
  attempts integer not null check (attempts > 0)
);

revoke all on uce_private.public_ingress_windows from public, anon, authenticated, service_role;

-- One bounded counter per admitted scope. The conflicting row serializes increments.
create function uce_private.take_ingress_slot(scope_key text, slot_limit integer)
returns boolean language sql volatile set search_path = ''
as $$
  insert into uce_private.public_ingress_windows as counters (scope, window_start, attempts)
  values (scope_key, date_bin(interval '1 minute', clock_timestamp(), '2000-01-01 00:00:00+00'), 1)
  on conflict (scope) do update
  set attempts = case when counters.window_start < excluded.window_start then 1 else counters.attempts + 1 end,
      window_start = greatest(counters.window_start, excluded.window_start)
  where counters.window_start < excluded.window_start or counters.attempts < slot_limit
  returning true;
$$;

revoke all on function uce_private.take_ingress_slot(text, integer) from public, anon, authenticated, service_role;

create function public.ingest_public_comment(target_project_id uuid, visitor_name text, comment_text text)
returns text language plpgsql security definer set search_path = ''
as $$
begin
  if uce_private.take_ingress_slot('comment:global', 60) is not true then
    return 'rate_limited';
  end if;
  if not exists (select 1 from public.published_projects where id = target_project_id) then
    return 'unavailable';
  end if;
  if uce_private.take_ingress_slot('comment:project:' || target_project_id::text, 5) is not true then
    return 'rate_limited';
  end if;
  perform public.receive_comment(target_project_id, visitor_name, comment_text);
  return 'accepted';
end;
$$;

revoke all on function public.ingest_public_comment(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.ingest_public_comment(uuid, text, text) to service_role;
