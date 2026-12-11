-- Optional synthetic data. Run only in a disposable local Supabase project.
\set ON_ERROR_STOP on
begin;

select set_config('uce.demo.student', :'demo_student', true),
       set_config('uce.demo.professor', :'demo_professor', true),
       set_config('uce.demo.admin', :'demo_admin', true);

do $$
declare
  student uuid := current_setting('uce.demo.student')::uuid;
  teacher uuid := current_setting('uce.demo.professor')::uuid;
  admin uuid := current_setting('uce.demo.admin')::uuid;
  discipline_id uuid;
  term_id uuid;
  project_id uuid;
  draft_id uuid;
  version_id uuid;
  review_id uuid;
  proposal_id uuid;
  draft_proposal_id uuid;
  comment_id uuid;
  sample record;
begin
  if not exists (select 1 from public.profiles where id = student and role = 'student'
    and status = 'approved' and display_name = 'Estudante de Demonstração')
    or not exists (select 1 from public.profiles where id = teacher and role = 'professor'
    and status = 'approved' and display_name = 'Docente de Demonstração')
    or not exists (select 1 from public.profiles where id = admin and role = 'admin'
    and status = 'approved' and display_name = 'Administração de Demonstração') then
    raise exception 'Use somente as três contas sintéticas descritas no roteiro local';
  end if;
  insert into public.academic_terms (code, starts_on, ends_on)
  values ('DEMO-HOMOLOG', '2026-08-01', '2026-12-01')
  on conflict (code) do nothing returning id into term_id;
  if term_id is null then
    raise exception 'Os dados demonstrativos já foram preparados';
  end if;
  select id into strict discipline_id from public.disciplines where code = 'UCE-I';

  perform set_config('request.jwt.claim.sub', student::text, true);
  project_id := public.create_project(discipline_id, term_id, teacher);
  select working_version_id into strict version_id from public.projects where id = project_id;
  perform public.add_project_asset(project_id, version_id, 'link', 'Referência fictícia para a atividade', 'https://example.org/');
  perform public.save_project_work(project_id, version_id,
    (select updated_at from public.project_versions where id = version_id),
    'Demonstração · Oficina de leitura de mapas',
    'Projeto fictício sobre leitura de mapas e percepção de percursos em um bairro imaginário.',
    'Experimentar formas acessíveis de representar percursos comunitários.',
    'Atividades em grupo com mapas fictícios.', 'Exemplo de roteiro comentado.',
    'Público de demonstração', 'Leitura coletiva e oficina', null, null, submit_for_review => true);
  select review_token into strict review_id from public.project_versions where id = version_id;
  perform set_config('request.jwt.claim.sub', teacher::text, true);
  perform public.review_project_version(project_id, version_id, review_id, true);

  perform set_config('request.jwt.claim.sub', student::text, true);
  draft_id := public.create_project(discipline_id, term_id, teacher);
  select working_version_id into strict version_id from public.projects where id = draft_id;
  perform public.save_project_work(draft_id, version_id,
    (select updated_at from public.project_versions where id = version_id),
    'Demonstração · Guia de trilhas imaginárias', 'Rascunho fictício para testar a área privada.',
    'Testar anexos e revisão', null, null, null, null, null, null);

  for sample in select * from (values
    ('Demonstração · Oficina de cartazes', 'topic_suggestion', 'available'),
    ('Demonstração · Sinalização comunitária', 'project_service_request', 'under_evaluation'),
    ('Demonstração · Acervo itinerante', 'project_service_request', 'in_development'),
    ('Demonstração · Mapa tátil', 'topic_suggestion', 'completed')
  ) as examples(title, kind, stage) loop
    proposal_id := public.receive_proposal(sample.kind::public.proposal_kind, sample.title,
      'Exemplo inteiramente fictício para homologação do mural.');
    perform set_config('request.jwt.claim.sub', admin::text, true);
    perform public.moderate_proposal(proposal_id, true);
    if sample.stage <> 'available' then
      perform set_config('request.jwt.claim.sub', teacher::text, true);
      perform public.select_proposal(proposal_id, project_id);
      if sample.stage in ('in_development', 'completed') then
        perform public.advance_proposal(proposal_id, 'in_development');
      end if;
      if sample.stage = 'completed' then
        perform public.advance_proposal(proposal_id, 'completed');
      end if;
    end if;
  end loop;

  draft_proposal_id := public.receive_proposal('topic_suggestion', 'Demonstração · Proposta para revisar',
    'Proposta fictícia pendente de moderação.');
  comment_id := public.receive_comment(project_id, 'Visitante de Demonstração', 'Comentário fictício para ilustrar o fluxo.');
  perform public.receive_comment(project_id, 'Visitante de Demonstração', 'Segundo comentário fictício, aguardando moderação.');
  perform set_config('request.jwt.claim.sub', teacher::text, true);
  perform public.moderate_comment(comment_id, true);
  raise notice 'Dados sintéticos criados. Rascunho: %. Proposta pendente: %.', draft_id, draft_proposal_id;
end;
$$;

commit;
