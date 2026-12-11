-- Execute como operador no SQL Editor do projeto correto.
-- Substitua o UUID zero pelo ID do usuário confirmado pelo Auth para o mesmo JWT do GET.
-- Substitua o caminho de exemplo pelo storage_path exato do objeto. Use apenas IDs, sem colar tokens.
begin read only;

set local uce.storage_probe_actor = '00000000-0000-0000-0000-000000000000';
set local uce.storage_probe_path = '10000000-0000-4000-8000-000000000001/10000000-0000-4000-8000-000000000002';
set local request.jwt.claim.sub = '';
set local request.jwt.claim.role = '';
set local storage.operation = 'storage.object.get_authenticated';
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', current_setting('uce.storage_probe_actor'), 'role', 'authenticated')::text,
  true
) is not null as contexto_json_configurado;

-- O operador lê os metadados e chama os helpers privados. A identidade vem do GUC.
select
  auth.uid() is not distinct from current_setting('uce.storage_probe_actor')::uuid as identidade_json_confere,
  p.id is not null as perfil_existe,
  p.role as papel_no_portal,
  p.status as situacao_da_conta,
  uce_private.active_role() as papel_ativo
from (values (current_setting('uce.storage_probe_actor')::uuid)) as alvo(id)
left join public.profiles p on p.id = alvo.id;

select
  v.status as situacao_da_versao,
  p.working_version_id is not distinct from v.id as versao_de_trabalho,
  p.published_version_id is not distinct from v.id as versao_publicada,
  pm.profile_id is not null as integrante,
  coalesce(pm.can_edit, false) as pode_editar,
  p.responsible_professor_id = current_setting('uce.storage_probe_actor')::uuid as professor_responsavel,
  uce_private.can_read_version(v.id) as pode_ler_versao
from public.project_assets a
join public.project_versions v on v.id = a.version_id
join public.projects p on p.id = v.project_id
left join public.project_members pm on pm.project_id = p.id
  and pm.profile_id = current_setting('uce.storage_probe_actor')::uuid
where a.storage_path = current_setting('uce.storage_probe_path');

select
  exists (
    select 1 from storage.objects
    where bucket_id = 'uce-project-materials' and name = current_setting('uce.storage_probe_path')
  ) as metadado_existe_para_operador,
  uce_private.can_read_material(current_setting('uce.storage_probe_path')) as pode_ler_material,
  uce_private.is_public_material(current_setting('uce.storage_probe_path')) as material_publicado,
  storage.allow_only_operation('object.get_authenticated') as helper_aceita_operacao,
  storage.allow_only_operation('storage.object.get_authenticated') as helper_aceita_prefixo,
  to_regprocedure('storage.allow_any_operation(text[])') is not null as helper_de_lista_instalado,
  has_table_privilege('authenticated', 'storage.objects', 'SELECT') as authenticated_tem_select,
  has_schema_privilege('authenticated', 'storage', 'USAGE') as authenticated_tem_storage_usage,
  has_function_privilege('authenticated', 'storage.allow_only_operation(text)', 'EXECUTE')
    as authenticated_pode_usar_helper;

select policyname, cmd, permissive, roles, qual
from pg_policies
where schemaname = 'storage' and tablename = 'objects' and cmd in ('SELECT', 'ALL')
order by policyname;

-- A partir daqui, os SELECTs de objetos e associações passam pela RLS de authenticated.
set local role authenticated;
select
  current_user = 'authenticated' as papel_sql_confere,
  auth.uid() is not distinct from current_setting('uce.storage_probe_actor')::uuid as identidade_json_confere,
  row_security_active('storage.objects') as rls_ativa,
  exists (
    select 1 from public.project_assets where storage_path = current_setting('uce.storage_probe_path')
  ) as associacao_visivel,
  exists (
    select 1 from storage.objects
    where bucket_id = 'uce-project-materials' and name = current_setting('uce.storage_probe_path')
  ) as metadado_visivel_com_rls;

set local storage.operation = 'object.get_authenticated';
select exists (
  select 1 from storage.objects
  where bucket_id = 'uce-project-materials' and name = current_setting('uce.storage_probe_path')
) as metadado_visivel_com_prefixo_curto;

set local storage.operation = 'storage.object.get_authenticated_info';
select
  storage.allow_only_operation('object.get_authenticated_info') as helper_aceita_operacao_de_metadados,
  exists (
    select 1 from storage.objects
    where bucket_id = 'uce-project-materials' and name = current_setting('uce.storage_probe_path')
  ) as metadado_visivel_para_consulta_de_metadados;

set local storage.operation = '';
select exists (
  select 1 from storage.objects
  where bucket_id = 'uce-project-materials' and name = current_setting('uce.storage_probe_path')
) as metadado_visivel_sem_operacao;

set local storage.operation = 'storage.object.list';
select exists (
  select 1 from storage.objects
  where bucket_id = 'uce-project-materials' and name = current_setting('uce.storage_probe_path')
) as metadado_visivel_para_listagem;

set local storage.operation = 'storage.object.sign';
select exists (
  select 1 from storage.objects
  where bucket_id = 'uce-project-materials' and name = current_setting('uce.storage_probe_path')
) as metadado_visivel_para_assinatura;

-- Compare com a claim escalar legada, sem a claim JSON.
set local request.jwt.claims = '';
set local storage.operation = 'storage.object.get_authenticated';
select set_config('request.jwt.claim.sub', current_setting('uce.storage_probe_actor'), true)
  is not null as contexto_escalar_configurado;
select
  auth.uid() is not distinct from current_setting('uce.storage_probe_actor')::uuid as identidade_escalar_confere,
  exists (
    select 1 from storage.objects
    where bucket_id = 'uce-project-materials' and name = current_setting('uce.storage_probe_path')
  ) as metadado_visivel_com_claim_escalar;

rollback;
