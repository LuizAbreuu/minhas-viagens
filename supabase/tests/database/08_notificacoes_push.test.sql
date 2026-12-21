-- Testes do envio de notificações push.
-- Rodar com: npx supabase test db
-- Cenário: Ana é dona e Bruno participa; Caio usa o aparelho do Bruno depois.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000001', 'ana@exemplo.com',   '{"full_name":"Ana"}'),
  ('b2000000-0000-0000-0000-000000000002', 'bruno@exemplo.com', '{"full_name":"Bruno"}'),
  ('c3000000-0000-0000-0000-000000000003', 'caio@exemplo.com',  '{"full_name":"Caio"}');

insert into public.cidades (id, place_id_externo, nome, estado, pais, pais_codigo, fuso_horario, lat, lng) values
  ('55555555-0000-0000-0000-000000000001', 'osm:R1', 'São Paulo', 'SP', 'Brasil', 'BR', 'America/Sao_Paulo', -23.55, -46.63),
  ('55555555-0000-0000-0000-000000000002', 'osm:R2', 'Lisboa', null, 'Portugal', 'PT', 'Europe/Lisbon', 38.72, -9.14);
insert into public.viagens (id, dono_id, nome, cidade_destino_id, data_ida, data_volta) values
  ('66666666-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Lisboa',
   '55555555-0000-0000-0000-000000000002', current_date + 40, current_date + 47);
insert into public.viagem_participantes (viagem_id, usuario_id, papel) values
  ('66666666-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'leitor');

-- ============================== APARELHOS =================================
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.registrar_dispositivo('ExponentPushToken[ana]', 'android') $$, 'Ana registra o aparelho');
select lives_ok($$ select public.registrar_dispositivo('ExponentPushToken[ana]', 'android') $$, 'registrar de novo não falha');
select is((select count(*)::int from public.dispositivos), 1, 'nem duplica');
select throws_ok($$ select public.registrar_dispositivo('qualquer', 'android') $$, '22023', null, 'token inválido é recusado');

select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select public.registrar_dispositivo('ExponentPushToken[compartilhado]', 'android');
select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select public.registrar_dispositivo('ExponentPushToken[compartilhado]', 'android');
select is((select count(*)::int from public.dispositivos), 1, 'o aparelho passa para quem entrou por último');
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.dispositivos), 0, 'e sai de quem usava antes');
select public.registrar_dispositivo('ExponentPushToken[bruno]', 'android');

-- A fila é só da Edge Function
select throws_ok($$ select public.reservar_notificacoes() $$, '42501', null, 'usuário não lê a fila');
select throws_ok($$ select public.conferir_segredo_push('x') $$, '42501', null, 'usuário não testa o segredo');
select throws_ok($$ select public.disparar_push() $$, '42501', null, 'usuário não dispara o envio');
select throws_ok($$ select * from public.envios_push $$, '42501', null, 'usuário não lê os envios');

-- Bruno desliga o aviso de 7 dias
insert into public.preferencias_notificacao (usuario_id, tipo, ativo)
values ('b2000000-0000-0000-0000-000000000002', 'lembrete_7d', false);
reset role;

-- ============================== FILA ======================================
set local role service_role;
select is(public.reservar_notificacoes(), '[]'::jsonb, 'nada vencido, nada a enviar');
reset role;

update public.notificacoes_agendadas set enviar_em = now() - interval '1 minute' where tipo = 'lembrete_7d';
update public.notificacoes_agendadas set enviar_em = now() - interval '7 hours' where tipo = 'lembrete_30d';

set local role service_role;
create temp table lote as select public.reservar_notificacoes() as m;
reset role;
select is((select jsonb_array_length(m) from lote), 1, 'só a Ana recebe: Bruno desligou o tipo e o de 30 dias atrasou demais');
select is((select m->0->>'token' from lote), 'ExponentPushToken[ana]', 'vai para o aparelho da Ana');
select is((select m->0->>'titulo' from lote), 'Uma semana para Lisboa ✈️', 'título do lembrete de 7 dias');
select is((select count(*)::int from public.notificacoes_agendadas where not enviada and tipo <> 'lembrete_1d'), 0,
          'todos os vencidos saem da fila');
set local role service_role;
select is(public.reservar_notificacoes(), '[]'::jsonb, 'reservar de novo não repete o envio');
select lives_ok($$ select public.devolver_notificacoes(array(select (m->0->>'id')::uuid from lote)) $$, 'falha temporária devolve à fila');
select is(jsonb_array_length(public.reservar_notificacoes()), 1, 'e o aviso sai na rodada seguinte');
reset role;

-- ============================== TEXTOS ====================================
delete from public.notificacoes_agendadas;
-- enviada = true: senão o gatilho do trecho reagenda e apaga esta linha
insert into public.notificacoes_agendadas (usuario_id, viagem_id, tipo, enviar_em, enviada) values
  ('a1000000-0000-0000-0000-000000000001', '66666666-0000-0000-0000-000000000001', 'lembrete_1d', '2030-03-09 12:00+00', true);
select is((select x.corpo from public.notificacoes_agendadas n, public.texto_notificacao(n) x),
          'Boa viagem! Seu roteiro está no app.', 'véspera sem trecho cadastrado');

insert into public.trechos (id, viagem_id, tipo, origem_cidade_id, destino_cidade_id, partida_em) values
  ('77777777-0000-0000-0000-000000000001', '66666666-0000-0000-0000-000000000001', 'aviao',
   '55555555-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000002', '2030-03-11 01:10+00');
select is((select x.corpo from public.notificacoes_agendadas n, public.texto_notificacao(n) x where n.tipo = 'lembrete_1d'
           and n.enviar_em = '2030-03-09 12:00+00'),
          'Seu voo sai às 22h10 de São Paulo.', 'véspera com a hora local da partida');
select is((select distinct x.corpo from public.notificacoes_agendadas n, public.texto_notificacao(n) x where n.tipo = 'checkin_voo'),
          'O check-in online do seu voo das 22h10 (São Paulo → Lisboa) já pode estar aberto.', 'texto do check-in');

-- ============================== RECIBOS ===================================
set local role service_role;
select public.registrar_envios_push('[{"ticket":"t1","token":"ExponentPushToken[ana]"},{"ticket":"t2","token":"ExponentPushToken[bruno]"}]');
select is(public.envios_push_a_conferir(), '[]'::jsonb, 'recibo só é conferido depois de 15 minutos');
reset role;
update public.envios_push set criado_em = now() - interval '20 minutes';
set local role service_role;
select is(jsonb_array_length(public.envios_push_a_conferir()), 2, 'dois recibos para conferir');
select public.concluir_envios_push(array['t1', 't2'], array['ExponentPushToken[bruno]']);
select is(public.envios_push_a_conferir(), '[]'::jsonb, 'conferidos saem da lista');
reset role;
select is((select array_agg(expo_push_token order by 1) from public.dispositivos),
          array['ExponentPushToken[ana]', 'ExponentPushToken[compartilhado]'], 'aparelho desativado é apagado');

-- ============================== CRON ======================================
select is((select schedule from cron.job where jobname = 'enviar-push'), '*/5 * * * *', 'cron a cada 5 minutos');
update public.notificacoes_agendadas set enviar_em = now();
select lives_ok($$ select public.disparar_push() $$, 'sem a URL no Vault, o cron não faz nada');
select is((select count(*)::int from net.http_request_queue), 0, 'nenhuma chamada na fila');
select vault.create_secret('http://localhost:1', 'push_project_url');
select public.disparar_push();
select is((select count(*)::int from net.http_request_queue where url = 'http://localhost:1/functions/v1/enviar-push'), 1,
          'com a URL, chama a Edge Function');
set local role service_role;
select ok(not public.conferir_segredo_push('errado'), 'segredo errado é recusado');
reset role;
select ok(public.conferir_segredo_push((select decrypted_secret from vault.decrypted_secrets where name = 'push_segredo')),
          'segredo certo é aceito');

select * from finish();
rollback;
