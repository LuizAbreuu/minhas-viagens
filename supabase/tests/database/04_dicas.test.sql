-- Testes das dicas e das dicas salvas.
-- Rodar com: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Ana e Bruno são amigos; Caio não é amigo de ninguém
insert into auth.users (id, email, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000001', 'ana@exemplo.com',   '{"full_name":"Ana"}'),
  ('b2000000-0000-0000-0000-000000000002', 'bruno@exemplo.com', '{"full_name":"Bruno"}'),
  ('c3000000-0000-0000-0000-000000000003', 'caio@exemplo.com',  '{"full_name":"Caio"}');
insert into public.amizades (solicitante_id, destinatario_id, status) values
  ('a1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'aceita');

insert into public.cidades (id, place_id_externo, nome, estado, pais, pais_codigo, fuso_horario, lat, lng) values
  ('55555555-0000-0000-0000-000000000001', 'osm:teste-lisboa', 'Lisboa', null, 'Portugal', 'PT', 'Europe/Lisbon', 38.72, -9.14);

-- Como Ana ------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$
  insert into public.dicas (id, cidade_id, titulo, descricao, categoria, faixa_preco)
  values ('d1000000-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000001',
          'Pastéis de Belém', 'Chegue cedo para evitar a fila.', 'restaurante', 1)
$$, 'Ana cria uma dica');
select is((select autor_id from public.dicas where id = 'd1000000-0000-0000-0000-000000000001'),
          'a1000000-0000-0000-0000-000000000001'::uuid, 'autor é quem criou');

select throws_ok($$
  insert into public.dicas (cidade_id, titulo, categoria, visibilidade)
  values ('55555555-0000-0000-0000-000000000001', 'Pública', 'passeio', 'publica')
$$, '42501', null, 'ainda não dá para criar dica pública');
select throws_ok($$
  insert into public.dicas (cidade_id, titulo, categoria, autor_id)
  values ('55555555-0000-0000-0000-000000000001', 'Falsa', 'passeio', 'b2000000-0000-0000-0000-000000000002')
$$, '42501', null, 'não cria dica em nome de outra pessoa');
select throws_ok($$
  insert into public.dicas (cidade_id, titulo, categoria, faixa_preco)
  values ('55555555-0000-0000-0000-000000000001', 'Cara demais', 'passeio', 5)
$$, '23514', null, 'faixa de preço vai de 1 a 4');
select throws_ok($$
  insert into public.dicas (cidade_id, titulo, categoria)
  values ('55555555-0000-0000-0000-000000000001', '   ', 'passeio')
$$, '23514', null, 'título não pode ser vazio');

-- Como Bruno (amigo) ---------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select titulo from public.dicas where id = 'd1000000-0000-0000-0000-000000000001'), 'Pastéis de Belém',
          'amigo vê a dica');
update public.dicas set titulo = 'Alterado' where id = 'd1000000-0000-0000-0000-000000000001';
delete from public.dicas where id = 'd1000000-0000-0000-0000-000000000001';

-- Bruno salva a dica numa viagem dele
insert into public.viagens (id, dono_id, nome, cidade_destino_id, data_ida, data_volta)
values ('66666666-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002',
        'Lisboa · teste', '55555555-0000-0000-0000-000000000001', current_date + 30, current_date + 37);
select lives_ok($$
  insert into public.dicas_salvas (dica_id, viagem_id)
  values ('d1000000-0000-0000-0000-000000000001', '66666666-0000-0000-0000-000000000001')
$$, 'amigo salva a dica na própria viagem');
select throws_ok($$
  update public.dicas_salvas set recomendo = true where dica_id = 'd1000000-0000-0000-0000-000000000001'
$$, '23514', null, '"recomendo" só depois de marcar que foi');
select lives_ok($$
  update public.dicas_salvas set status = 'fui', recomendo = true where dica_id = 'd1000000-0000-0000-0000-000000000001'
$$, 'marca "Fui e recomendo"');

-- Como Ana: a dica não mudou -------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select titulo from public.dicas where id = 'd1000000-0000-0000-0000-000000000001'), 'Pastéis de Belém',
          'amigo não edita nem apaga a dica');
select is((select count(*)::int from public.dicas_salvas), 0, 'Ana não vê o que Bruno salvou numa viagem só dele');

-- Como Caio (não é amigo) ----------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from public.dicas), 0, 'quem não é amigo não vê a dica');

insert into public.viagens (id, dono_id, nome, cidade_destino_id, data_ida, data_volta)
values ('66666666-0000-0000-0000-000000000002', 'c3000000-0000-0000-0000-000000000003',
        'Lisboa · Caio', '55555555-0000-0000-0000-000000000001', current_date + 30, current_date + 37);
select throws_ok($$
  insert into public.dicas_salvas (dica_id, viagem_id)
  values ('d1000000-0000-0000-0000-000000000001', '66666666-0000-0000-0000-000000000002')
$$, '42501', null, 'não salva dica que não consegue ver');
select throws_ok($$
  insert into public.dicas_salvas (dica_id, viagem_id)
  values ('d1000000-0000-0000-0000-000000000001', '66666666-0000-0000-0000-000000000001')
$$, '42501', null, 'não salva em viagem de que não participa');

-- Amizade desfeita: Bruno deixa de ver ---------------------------------------
reset role;
delete from public.amizades;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.dicas), 0, 'depois de desfazer a amizade, a dica some');

-- Ana apaga a própria dica
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
delete from public.dicas where id = 'd1000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.dicas), 0, 'autor apaga a própria dica');

select * from finish();
rollback;
