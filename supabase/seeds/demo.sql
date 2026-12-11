-- Optional fixture. Apply only to an isolated local development database.
insert into public.academic_terms (id, code, starts_on, ends_on)
values ('10000000-0000-4000-8000-000000000001', 'DEMO-2026.2', '2026-08-10', '2026-12-18')
on conflict (code) do nothing;

insert into public.proposals (id, kind, title, description)
values
  ('10000000-0000-4000-8000-000000000002', 'topic_suggestion',
   'Oficina de mapas acessíveis', 'Proposta fictícia de oficina para explorar acessibilidade em mapas.'),
  ('10000000-0000-4000-8000-000000000003', 'project_service_request',
   'Catálogo de uma biblioteca comunitária fictícia', 'Solicitação demonstrativa de organização de um acervo fictício.')
on conflict (id) do nothing;
