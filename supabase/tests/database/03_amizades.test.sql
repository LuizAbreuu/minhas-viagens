-- Testes das amizades e do código de amigo.
-- Rodar com: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000001', 'ana@exemplo.com',   '{"full_name":"Ana"}'),
  ('b2000000-0000-0000-0000-000000000002', 'bruno@exemplo.com', '{"full_name":"Bruno"}'),
  ('c3000000-0000-0000-0000-000000000003', 'caio@exemplo.com',  '{"full_name":"Caio"}');

-- Código de amigo -----------------------------------------------------------
select ok((select bool_and(codigo_amigo ~ '^[2-9A-HJ-NP-Z]{8}$') from public.usuarios),
          'todo usuário ganha um código de 8 caracteres sem 0, 1, I e O');
select is((select count(distinct codigo_amigo)::int from public.usuarios), (select count(*)::int from public.usuarios),
          'códigos diferentes para cada usuário');

update public.usuarios set codigo_amigo = 'ANAANA22' where id = 'a1000000-0000-0000-0000-000000000001';

-- Como Bruno
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$ update public.usuarios set codigo_amigo = 'XXXXXXXX' where id = auth.uid() $$,
                 '42501', null, 'usuário não troca o próprio código');
select lives_ok($$ update public.usuarios set nome = 'Bruno S.' where id = auth.uid() $$,
                'usuário continua editando o nome');

select is((select nome from public.buscar_usuario_por_codigo('anaa-na22')), 'Ana',
          'busca por código ignora maiúsculas e traço');
select is((select count(*)::int from public.buscar_usuario_por_codigo('ZZZZZZZZ')), 0, 'código inexistente não acha ninguém');

select is((select count(*)::int from public.usuarios where id = 'a1000000-0000-0000-0000-000000000001'), 0,
          'antes da amizade, Bruno não vê o perfil da Ana');
select is((select count(*)::int from public.amizades), 0, 'tabela amizades não é lida direto');

select is(public.pedir_amizade('a1000000-0000-0000-0000-000000000001'), 'enviado', 'Bruno pede amizade à Ana');
select is(public.pedir_amizade('a1000000-0000-0000-0000-000000000001'), 'enviado', 'pedir de novo não duplica');
select is((select situacao from public.minhas_amizades()), 'enviado', 'Bruno vê o pedido como enviado');
select throws_ok($$ select public.pedir_amizade(auth.uid()) $$, 'P0001', null, 'não adiciona a si mesmo');
select throws_ok($$ insert into public.amizades (solicitante_id, destinatario_id)
                    values (auth.uid(), 'c3000000-0000-0000-0000-000000000003') $$,
                 '42501', null, 'não escreve direto na tabela');

-- Como Ana: recusa
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select situacao from public.minhas_amizades()), 'recebido', 'Ana vê o pedido recebido');
select lives_ok($$ select public.responder_amizade((select id from public.minhas_amizades()), false) $$, 'Ana recusa');
select is((select count(*)::int from public.minhas_amizades()), 0, 'depois de recusar, Ana não vê mais o pedido');

-- Como Bruno: não fica sabendo da recusa
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select situacao from public.minhas_amizades()), 'enviado', 'para o Bruno o pedido continua enviado');
select is(public.pedir_amizade('a1000000-0000-0000-0000-000000000001'), 'enviado', 'pedir de novo não reabre o pedido');

-- Como Ana: muda de ideia e pede ao Bruno -> vira amizade
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.pedir_amizade('b2000000-0000-0000-0000-000000000002'), 'amigo', 'Ana pede ao Bruno e viram amigos');
select is((select nome from public.usuarios where id = 'b2000000-0000-0000-0000-000000000002'), 'Bruno S.',
          'amigos veem o perfil um do outro');
select ok(public.sao_amigos('b2000000-0000-0000-0000-000000000002'), 'sao_amigos() reconhece a amizade');

-- Caio pede à Ana; Ana aceita
select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is(public.pedir_amizade('a1000000-0000-0000-0000-000000000001'), 'enviado', 'Caio pede amizade à Ana');
select throws_ok($$ select public.responder_amizade((select id from public.minhas_amizades()), true) $$,
                 'P0002', null, 'quem pediu não aceita o próprio pedido');
select throws_ok($$ select public.desfazer_amizade(gen_random_uuid()) $$,
                 'P0002', null, 'não desfaz amizade que não existe');

select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.responder_amizade(
                     (select id from public.minhas_amizades() where usuario_id = 'c3000000-0000-0000-0000-000000000003'), true) $$,
                'Ana aceita o Caio');
select is((select array_agg(nome order by nome) from public.minhas_amizades() where situacao = 'amigo'),
          array['Bruno S.', 'Caio'], 'Ana tem dois amigos');

-- Bruno não vê o Caio (amigo de amigo não é amigo)
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.usuarios where id = 'c3000000-0000-0000-0000-000000000003'), 0,
          'amigo de amigo não aparece');

-- Bruno desfaz a amizade com a Ana
select lives_ok($$ select public.desfazer_amizade((select id from public.minhas_amizades())) $$, 'Bruno desfaz a amizade');
select ok(not public.sao_amigos('a1000000-0000-0000-0000-000000000001'), 'deixam de ser amigos');

select * from finish();
rollback;
