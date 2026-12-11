import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
await db.waitReady
const version = await db.query('select version()')
console.log(version.rows[0].version)

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create schema auth;
    create schema storage;
    grant usage on schema auth, storage to anon, authenticated, service_role;
    create function auth.uid() returns uuid language sql stable
    as $$ select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    )::uuid $$;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb, is_anonymous boolean default false);
    create table storage.buckets (id text primary key, name text unique, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (
      id uuid primary key default gen_random_uuid(),
      bucket_id text references storage.buckets,
      name text not null,
      metadata jsonb,
      unique (bucket_id, name)
    );
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
    create function storage.allow_only_operation(expected text) returns boolean language sql stable
    as $$ select coalesce(
      nullif(regexp_replace(expected, '^storage\\.', ''), '') =
      regexp_replace(current_setting('storage.operation', true), '^storage\\.', ''), false
    ) $$;
    create function storage.allow_any_operation(expected text[]) returns boolean language sql stable
    as $$ select exists (
      select 1 from unnest(expected) as operations(operation)
      where storage.allow_only_operation(operation)
    ) $$;
  `)

  const migrationsFolder = 'supabase/migrations'
  for (const name of (await readdir(migrationsFolder))
    .filter((file) => file.endsWith('.sql'))
    .sort()) {
    if (name.startsWith('20261211000600')) {
      await db.exec(`
        do $$
        declare
          s uuid := gen_random_uuid();
          f uuid := gen_random_uuid();
          t uuid := gen_random_uuid();
          p uuid := gen_random_uuid();
          v uuid := gen_random_uuid();
        begin
          insert into auth.users(id, raw_user_meta_data) values
            (s, '{"display_name":"Estudante legado"}'), (f, '{"display_name":"Professor legado"}');
          update public.profiles set status = 'approved' where id in (s, f);
          update public.profiles set role = 'professor' where id = f;
          insert into public.academic_terms(id, code, starts_on, ends_on)
          values (t, 'LEGACY', '2026-01-01', '2026-06-30');
          insert into public.projects(id, discipline_id, academic_term_id, responsible_professor_id, created_by)
          values (p, (select id from public.disciplines where code = 'UCE-I'), t, f, s);
          insert into public.project_members(project_id, profile_id, can_edit) values (p, s, true);
          insert into public.project_versions(id, project_id, version_number, status, title, description, objectives,
              submitted_at, review_token, reviewed_at, reviewed_by)
          values (v, p, 1, 'approved', 'Publicação legada', 'Descrição', 'Objetivos',
                  now(), gen_random_uuid(), now(), f);
          update public.projects set published_version_id = v where id = p;
          insert into public.project_assets(version_id, kind, label, storage_path)
          values (v, 'document', 'Arquivo legado', v::text || '/' || gen_random_uuid()::text);
        end $$;
      `)
    }
    await db.exec(await readFile(`${migrationsFolder}/${name}`, 'utf8'))
    console.log(`Applied ${name}`)
  }
  await db.exec(`
    set role anon;
    do $$
    begin
      if not exists (
        select 1 from public.published_projects p
        join public.published_project_assets a on a.project_id = p.id
        where p.title = 'Publicação legada' and p.professor_name = 'Professor legado'
          and p.student_names = array['Estudante legado']
          and a.label = 'Arquivo legado'
      ) then
        raise exception 'Legacy publication failed to migrate';
      end if;
    end $$;
    reset role;
  `)
  console.log(
    'Upgrade fixture: legacy publication, team backfill, and asset remained visible',
  )

  const testSql = await readFile('supabase/tests/portal_uce.sql', 'utf8')
  const checks = []
  await db.exec(testSql, {
    onNotice: ({ message }) => {
      if (message.startsWith('OK:')) {
        checks.push(message)
        console.log(message)
      }
    },
  })
  console.log(
    `Completed ${checks.length} test assertions, transactions rolled back`,
  )
  const diagnosticFixture = await db.query(`
    select p.created_by as actor, a.storage_path as path
    from public.projects p
    join public.project_assets a on a.version_id = p.published_version_id
    where a.label = 'Arquivo legado'
  `)
  const { actor, path } = diagnosticFixture.rows[0]
  await db.query(
    'insert into storage.objects(bucket_id, name) values ($1, $2)',
    ['uce-project-materials', path],
  )
  const diagnosticSql = await readFile(
    'supabase/tests/diagnose_storage_read.sql',
    'utf8',
  )
  const diagnostic = await db.exec(
    diagnosticSql
      .replace('00000000-0000-0000-0000-000000000000', actor)
      .replace(/(?<=set local uce\.storage_probe_path = ')[^']+/, path),
  )
  const report = Object.assign(
    {},
    ...diagnostic.flatMap(({ rows }) => rows.slice(0, 1)),
  )
  for (const key of [
    'identidade_json_confere',
    'pode_ler_versao',
    'pode_ler_material',
    'rls_ativa',
    'metadado_visivel_com_rls',
    'metadado_visivel_com_prefixo_curto',
    'helper_aceita_operacao_de_metadados',
    'metadado_visivel_para_consulta_de_metadados',
    'metadado_visivel_com_claim_escalar',
  ]) {
    if (report[key] !== true)
      throw new Error(`Unexpected Storage diagnostic: ${key}`)
  }
  for (const key of [
    'metadado_visivel_sem_operacao',
    'metadado_visivel_para_listagem',
    'metadado_visivel_para_assinatura',
  ]) {
    if (report[key] !== false)
      throw new Error(`Unexpected Storage diagnostic: ${key}`)
  }
  console.log('Read-only Storage diagnostic verified with a synthetic object')
  const demos = await readFile('supabase/seeds/demo.sql', 'utf8')
  await db.exec(demos)
  await db.exec(demos)
  console.log('Demonstration seed applied twice successfully')

  const demonstrationIds = [
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000003',
  ]
  const names = [
    'Estudante de Demonstração',
    'Docente de Demonstração',
    'Administração de Demonstração',
  ]
  const roles = ['student', 'professor', 'admin']
  for (let i = 0; i < demonstrationIds.length; i++) {
    await db.query(
      'insert into auth.users (id, raw_user_meta_data) values ($1, $2)',
      [demonstrationIds[i], { display_name: names[i] }],
    )
    await db.query(
      'update public.profiles set role = $1, status = $2 where id = $3',
      [roles[i], 'approved', demonstrationIds[i]],
    )
  }
  let demo = await readFile('supabase/seeds/homologacao.sql', 'utf8')
  demo = demo
    .split('\n')
    .filter((line) => !line.startsWith('\\set'))
    .join('\n')
  for (const [i, role] of roles.entries()) {
    demo = demo.replace(":'demo_" + role + "'", "'" + demonstrationIds[i] + "'")
  }
  await db.exec(demo)
  const publication = await db.query(
    "select count(*) as count from public.published_projects where title like 'Demonstração%'",
  )
  const states = await db.query(
    "select count(distinct development_stage) as count from public.approved_proposals where title like 'Demonstração%'",
  )
  if (
    Number(publication.rows[0].count) !== 1 ||
    Number(states.rows[0].count) !== 4
  )
    throw new Error('Demonstration data incomplete')
  console.log(
    'Homologation fixture: published project and all four development states confirmed',
  )
} catch (error) {
  console.error(error.code, error.message, error.detail, error.where)
  process.exitCode = 1
} finally {
  await db.close()
}
