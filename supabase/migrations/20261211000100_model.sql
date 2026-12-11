create schema uce_private;
revoke all on schema uce_private from public, anon, authenticated, service_role;

create type public.account_role as enum ('student', 'professor', 'admin');
create type public.account_status as enum ('pending', 'approved', 'disabled');
create type public.version_status as enum ('draft', 'in_review', 'changes_requested', 'approved');
create type public.asset_kind as enum ('image', 'document', 'link');
create type public.moderation_status as enum ('pending', 'approved', 'rejected');
create type public.proposal_kind as enum ('topic_suggestion', 'project_service_request');
create type public.proposal_stage as enum ('available', 'under_evaluation', 'in_development', 'completed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 120),
  role public.account_role not null default 'student',
  status public.account_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (role = 'student' or status <> 'pending')
);

create table public.profile_academic_data (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  enrollment_number text check (char_length(btrim(enrollment_number)) between 1 and 40),
  academic_program text check (char_length(btrim(academic_program)) between 1 and 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.disciplines (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(btrim(code)) between 1 and 24),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.academic_terms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(btrim(code)) between 1 and 24),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  discipline_id uuid not null references public.disciplines(id),
  academic_term_id uuid not null references public.academic_terms(id),
  responsible_professor_id uuid not null references public.profiles(id),
  created_by uuid not null references public.profiles(id),
  working_version_id uuid,
  published_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (responsible_professor_id <> created_by),
  check (working_version_id is null or working_version_id is distinct from published_version_id)
);

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  profile_id uuid not null references public.profiles(id),
  can_edit boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (project_id, profile_id)
);

create table public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  status public.version_status not null default 'draft',
  title text check (char_length(title) <= 200),
  description text check (char_length(description) <= 20000),
  objectives text check (char_length(objectives) <= 12000),
  methodology text check (char_length(methodology) <= 16000),
  results text check (char_length(results) <= 16000),
  review_notes text check (char_length(review_notes) <= 4000),
  review_token uuid,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, version_number),
  unique (project_id, id),
  check ((status = 'draft' and submitted_at is null and review_token is null)
         or (status <> 'draft' and submitted_at is not null and review_token is not null)),
  check (status not in ('in_review', 'approved') or (
    coalesce(title ~ '[^[:space:]]', false)
    and coalesce(description ~ '[^[:space:]]', false)
    and coalesce(objectives ~ '[^[:space:]]', false)
  )),
  check (
    (status in ('draft', 'in_review') and reviewed_by is null and reviewed_at is null and review_notes is null)
    or (status = 'approved' and reviewed_by is not null and reviewed_at is not null and review_notes is null)
    or (status = 'changes_requested' and reviewed_by is not null and reviewed_at is not null
        and coalesce(review_notes ~ '[^[:space:]]', false))
  )
);

alter table public.projects
  add constraint projects_working_version_fk foreign key (id, working_version_id)
    references public.project_versions(project_id, id),
  add constraint projects_published_version_fk foreign key (id, published_version_id)
    references public.project_versions(project_id, id);

create unique index project_versions_one_working_idx on public.project_versions (project_id)
  where status <> 'approved';

create table public.project_assets (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.project_versions(id) on delete cascade,
  kind public.asset_kind not null,
  label text not null check (char_length(btrim(label)) between 1 and 160),
  external_url text check (char_length(external_url) <= 2048 and external_url ~* '^https://[^[:space:]]+$'),
  storage_path text unique,
  created_at timestamptz not null default now(),
  check (
    (kind = 'link' and external_url is not null and storage_path is null)
    or (kind in ('image', 'document') and external_url is null and storage_path is not null
        and storage_path ~ ('^' || version_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
  )
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_name text not null check (char_length(btrim(author_name)) between 1 and 120 and author_name ~ '[^[:space:]]'),
  body text not null check (char_length(btrim(body)) between 1 and 4000 and body ~ '[^[:space:]]'),
  moderation_status public.moderation_status not null default 'pending',
  moderated_by uuid references public.profiles(id),
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (moderation_status = 'pending' and moderated_by is null and moderated_at is null)
    or (moderation_status <> 'pending' and moderated_by is not null and moderated_at is not null)
  )
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  kind public.proposal_kind not null,
  title text not null check (char_length(btrim(title)) between 1 and 200 and title ~ '[^[:space:]]'),
  description text not null check (char_length(btrim(description)) between 1 and 12000 and description ~ '[^[:space:]]'),
  moderation_status public.moderation_status not null default 'pending',
  development_stage public.proposal_stage not null default 'available',
  moderated_by uuid references public.profiles(id),
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (moderation_status = 'approved' or development_stage = 'available'),
  check (
    (moderation_status = 'pending' and moderated_by is null and moderated_at is null)
    or (moderation_status <> 'pending' and moderated_by is not null and moderated_at is not null)
  )
);

create table public.proposal_contacts (
  proposal_id uuid primary key references public.proposals(id) on delete cascade,
  contact_name text check (char_length(btrim(contact_name)) between 1 and 120),
  contact_email text check (char_length(contact_email) <= 254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  created_at timestamptz not null default now(),
  check (contact_name is not null or contact_email is not null)
);

create table public.interests (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  profile_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (proposal_id, profile_id)
);

create table public.proposal_projects (
  proposal_id uuid primary key references public.proposals(id),
  project_id uuid not null references public.projects(id),
  selected_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index projects_discipline_idx on public.projects (discipline_id);
create index projects_term_idx on public.projects (academic_term_id);
create index projects_professor_idx on public.projects (responsible_professor_id);
create index projects_creator_idx on public.projects (created_by);
create index project_members_profile_idx on public.project_members (profile_id);
create index project_assets_version_idx on public.project_assets (version_id);
create index project_versions_reviewer_idx on public.project_versions (reviewed_by);
create index comments_project_status_idx on public.comments (project_id, moderation_status, created_at);
create index comments_moderator_idx on public.comments (moderated_by);
create index proposals_status_idx on public.proposals (moderation_status, development_stage, created_at);
create index proposals_moderator_idx on public.proposals (moderated_by);
create index interests_profile_idx on public.interests (profile_id);
create index proposal_projects_project_idx on public.proposal_projects (project_id);
create index proposal_projects_selector_idx on public.proposal_projects (selected_by);

alter table public.profiles enable row level security;
alter table public.profile_academic_data enable row level security;
alter table public.disciplines enable row level security;
alter table public.academic_terms enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_versions enable row level security;
alter table public.project_assets enable row level security;
alter table public.comments enable row level security;
alter table public.proposals enable row level security;
alter table public.proposal_contacts enable row level security;
alter table public.interests enable row level security;
alter table public.proposal_projects enable row level security;

revoke all on table
  public.profiles, public.profile_academic_data, public.disciplines, public.academic_terms,
  public.projects, public.project_members, public.project_versions, public.project_assets,
  public.comments, public.proposals, public.proposal_contacts, public.interests, public.proposal_projects
from public, anon, authenticated, service_role;

create function uce_private.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function uce_private.touch_updated_at();
create trigger profile_academic_data_touch before update on public.profile_academic_data
  for each row execute function uce_private.touch_updated_at();
create trigger projects_touch before update on public.projects
  for each row execute function uce_private.touch_updated_at();
create trigger project_versions_touch before update on public.project_versions
  for each row execute function uce_private.touch_updated_at();
create trigger proposals_touch before update on public.proposals
  for each row execute function uce_private.touch_updated_at();

create function uce_private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(new.is_anonymous, false) then
    insert into public.profiles (id, display_name, role, status)
    values (
      new.id,
      coalesce(nullif(btrim(left(btrim(new.raw_user_meta_data ->> 'display_name'), 120)), ''), 'Estudante'),
      'student', 'pending'
    );
  end if;
  return new;
end;
$$;

create trigger uce_auth_user_profile after insert on auth.users
  for each row execute function uce_private.handle_new_user();

insert into public.profiles (id, display_name)
select id, coalesce(nullif(btrim(left(btrim(raw_user_meta_data ->> 'display_name'), 120)), ''), 'Estudante')
from auth.users
where not coalesce(is_anonymous, false)
on conflict (id) do nothing;

revoke all on all functions in schema uce_private from public, anon, authenticated, service_role;
