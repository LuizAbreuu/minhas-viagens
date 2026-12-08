-- Testes de dicas_da_viagem(): dicas dos amigos para o destino e selo "Fui e recomendo".
-- Rodar com: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Ana deixa dicas. Bruno e Caio são amigos da Ana (não entre si).
-- Dani viaja com o Bruno, mas não é amiga da Ana.
insert into auth.users (id, email, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000001', 'ana@exemplo.com',   '{"full_name":"Ana"}'),
  ('b2000000-0000-0000-0000-000000000002', 'bruno@exemplo.com', '{"full_name":"Bruno"}'),
  ('c3000000-0000-0000-0000-000000000003', 'caio@exemplo.com',  '{"full_name":"Caio"}'),
  ('d4000000-0000-0000-0000-000000000004', 'dani@exemplo.com',  '{"full_name":"Dani"}');
insert into public.amizades (solicitante_id, destinatario_id, status) values
  ('a1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'aceita'),
  ('a1000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000003', 'aceita');

insert into public.cidades (id, place_id_externo, nome, estado, pais, pais_codigo, fuso_horario, lat, lng) values
  ('55555555-0000-0000-0000-000000000001', 'osm:teste-lisboa', 'Lisboa', null, 'Portugal', 'PT', 'Europe/Lisbon', 38.72, -9.14),
  ('55555555-0000-0000-0000-000000000002', 'osm:teste-porto',  'Porto',  null, 'Portugal', 'PT', 'Europe/Lisbon', 41.15, -8.61);

insert into public.dicas (id, autor_id, cidade_id, titulo, categoria) values
  ('d1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000001', 'Pastéis de Belém', 'restaurante'),
  ('d1000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000001', 'Elétrico 28 lotado', 'evite'),
  ('d1000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000002', 'Livraria Lello', 'passeio');

insert into public.viagens (id, dono_id, nome, cidade_destino_id, data_ida, data_volta) values
  ('66666666-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'Lisboa · Bruno',
   '55555555-0000-0000-0000-000000000001', current_date + 30, current_date + 37),
  ('66666666-0000-0000-0000-000000000002', 'c3000000-0000-0000-0000-000000000003', 'Lisboa · Caio',
   '55555555-0000-0000-0000-000000000001', current_date + 60, current_date + 64);
insert into public.viagem_participantes (viagem_id, usuario_id, papel) values
  ('66666666-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000004', 'editor');

-- Como Bruno ------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.dicas_da_viagem('66666666-0000-0000-0000-000000000001')), 2,
          'Bruno vê as 2 dicas da Ana para Lisboa (a do Porto não entra)');
select is((select autor_nome from public.dicas_da_viagem('66666666-0000-0000-0000-000000000001') limit 1), 'Ana',
          'traz o nome do autor');
select ok((select bool_and(salva is null) from public.dicas_da_viagem('66666666-0000-0000-0000-000000000001')),
          'nada salvo ainda');

insert into public.dicas_salvas (dica_id, viagem_id)
values ('d1000000-0000-0000-0000-000000000001', '66666666-0000-0000-0000-000000000001');
select is((select salva from public.dicas_da_viagem('66666666-0000-0000-0000-000000000001')
           where id = 'd1000000-0000-0000-0000-000000000001'), 'quero_ir'::public.status_dica_salva,
          'dica salva aparece como quero ir');
select is((select id from public.dicas_da_viagem('66666666-0000-0000-0000-000000000001') limit 1),
          'd1000000-0000-0000-0000-000000000001'::uuid, 'dicas salvas vêm primeiro');

update public.dicas_salvas set status = 'fui', recomendo = true
where dica_id = 'd1000000-0000-0000-0000-000000000001';
select is((select recomendado_por from public.dicas_da_viagem('66666666-0000-0000-0000-000000000001')
           where id = 'd1000000-0000-0000-0000-000000000001'), array['Você'],
          'Bruno vê o próprio selo como "Você"');

-- Como Dani (viaja com o Bruno, não é amiga da Ana) ---------------------------
select set_config('request.jwt.claims', '{"sub":"d4000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.dicas_da_viagem('66666666-0000-0000-0000-000000000001')), 0,
          'quem não é amigo do autor não vê as dicas, mesmo na mesma viagem');

-- Como Caio (amigo da Ana, não do Bruno) --------------------------------------
select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from public.dicas_da_viagem('66666666-0000-0000-0000-000000000001')), 0,
          'não vê nada de viagem de que não participa');
select is((select recomendado_por from public.dicas_da_viagem('66666666-0000-0000-0000-000000000002')
           where id = 'd1000000-0000-0000-0000-000000000001'), '{}'::text[],
          'selo de quem não é amigo não aparece');

reset role;
insert into public.amizades (solicitante_id, destinatario_id, status) values
  ('b2000000-0000-0000-0000-000000000002', 'c3000000-0000-0000-0000-000000000003', 'aceita');
set local role authenticated;
select is((select recomendado_por from public.dicas_da_viagem('66666666-0000-0000-0000-000000000002')
           where id = 'd1000000-0000-0000-0000-000000000001'), array['Bruno'],
          'depois de virarem amigos, Caio vê que o Bruno recomenda');
select ok((select salva is null from public.dicas_da_viagem('66666666-0000-0000-0000-000000000002')
           where id = 'd1000000-0000-0000-0000-000000000001'),
          'o que o Bruno salvou não aparece como salvo para o Caio');

select * from finish();
rollback;
