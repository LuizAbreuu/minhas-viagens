-- Testes das regras de acesso e automações do MVP.
-- Rodar com: npx supabase test db
-- Cenário: Ana cria uma viagem; Bia entra por convite como leitora;
-- Carlos começa de fora e depois vira editor.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Usuários de teste --------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-00000000000a', 'ana@exemplo.com',    '{"full_name":"Ana"}'),
  ('b0000000-0000-0000-0000-00000000000b', 'bia@exemplo.com',    '{"full_name":"Bia"}'),
  ('c0000000-0000-0000-0000-00000000000c', 'carlos@exemplo.com', '{"full_name":"Carlos"}');

select is((select count(*)::int from public.usuarios), 3, 'cadastro no Auth cria a linha em usuarios');
select is((select nome from public.usuarios where email = 'ana@exemplo.com'), 'Ana', 'nome vem do login social');

-- ============================== ANA ======================================
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$
  insert into public.cidades (id, place_id_externo, nome, estado, pais, pais_codigo, fuso_horario, lat, lng) values
    ('11111111-0000-0000-0000-000000000001', 'osm:R1224652', 'Buenos Aires', null, 'Argentina', 'AR', 'America/Argentina/Buenos_Aires', -34.60, -58.38),
    ('11111111-0000-0000-0000-000000000002', 'osm:R298285',  'São Paulo', 'SP', 'Brasil', 'BR', 'America/Sao_Paulo', -23.55, -46.63)
$$, 'usuário logado cadastra cidades no catálogo');

select throws_ok($$
  insert into public.cidades (place_id_externo, nome, pais, pais_codigo, fuso_horario, lat, lng)
  values ('osm:X', 'Lugar', 'Lugar', 'XX', 'Lua/Base_Alfa', 0, 0)
$$, '22023', null, 'fuso horário inválido é recusado');

select lives_ok($$
  insert into public.viagens (id, dono_id, nome, cidade_destino_id, data_ida, data_volta)
  values ('22222222-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a',
          'Buenos Aires · teste', '11111111-0000-0000-0000-000000000001',
          current_date + 40, current_date + 46)
  returning id
$$, 'dona cria a viagem e consegue ler o retorno (insert ... returning)');

select is((select papel::text from public.viagem_participantes
           where viagem_id = '22222222-0000-0000-0000-000000000001'), 'dono',
          'criadora vira participante com papel dono');

select is((select count(*)::int from public.notificacoes_agendadas
           where viagem_id = '22222222-0000-0000-0000-000000000001'), 3,
          'lembretes de 30, 7 e 1 dia agendados para a dona');

select is((select enviar_em from public.notificacoes_agendadas
           where viagem_id = '22222222-0000-0000-0000-000000000001' and tipo = 'lembrete_1d'),
          ((current_date + 39) + time '09:00') at time zone 'America/Argentina/Buenos_Aires',
          'lembrete de 1 dia sai às 9h no fuso do destino');

-- Trecho com valor -> gasto de Passagem ligado
select lives_ok($$
  insert into public.trechos (id, viagem_id, tipo, origem_cidade_id, destino_cidade_id,
                              partida_em, companhia, numero, valor, moeda, valor_brl, data_compra,
                              pago_por_id, qtd_pessoas)
  values ('33333333-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', 'aviao',
          '11111111-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001',
          ((current_date + 40) + time '08:10') at time zone 'America/Sao_Paulo',
          'LATAM', 'LA 8012', 1280, 'BRL', 1280, current_date,
          'a0000000-0000-0000-0000-00000000000a', 2)
$$, 'dona cadastra um voo com valor');

select is((select valor from public.gastos where trecho_id = '33333333-0000-0000-0000-000000000001'),
          1280.00::numeric, 'o voo criou um gasto de Passagem com o mesmo valor');
select is((select categoria::text from public.gastos where trecho_id = '33333333-0000-0000-0000-000000000001'),
          'passagem', 'categoria do gasto é passagem');
select is((select count(*)::int from public.notificacoes_agendadas
           where viagem_id = '22222222-0000-0000-0000-000000000001' and tipo = 'checkin_voo'), 1,
          'aviso de check-in agendado 24h antes do voo');

update public.trechos set valor = 1500, valor_brl = 1500 where id = '33333333-0000-0000-0000-000000000001';
select is((select valor from public.gastos where trecho_id = '33333333-0000-0000-0000-000000000001'),
          1500.00::numeric, 'mudar o valor no trecho atualiza o gasto');

update public.gastos set valor = 1, valor_brl = 1 where trecho_id = '33333333-0000-0000-0000-000000000001';
select is((select valor from public.gastos where trecho_id = '33333333-0000-0000-0000-000000000001'),
          1500.00::numeric, 'gasto ligado ao trecho não é editado direto');

select throws_ok($$
  insert into public.gastos (viagem_id, categoria, valor, moeda, valor_brl)
  values ('22222222-0000-0000-0000-000000000001', 'alimentacao', 100, 'BRL', 90)
$$, '23514', null, 'gasto em real precisa ter valor_brl = valor');

select throws_ok($$
  insert into public.gastos (viagem_id, categoria, valor, moeda, valor_brl)
  values ('22222222-0000-0000-0000-000000000001', 'alimentacao', 45000, 'ARS', 247.5)
$$, '23514', null, 'gasto em moeda estrangeira exige a cotação');

select lives_ok($$
  insert into public.gastos (viagem_id, categoria, descricao, valor, moeda, cotacao, cotacao_data, valor_brl, pago_por_id, qtd_pessoas)
  values ('22222222-0000-0000-0000-000000000001', 'alimentacao', 'Jantar em Palermo',
          45000, 'ARS', 0.0055, current_date - 1, 247.50, 'a0000000-0000-0000-0000-00000000000a', 3)
$$, 'gasto em pesos com PTAX registrada');

select lives_ok($$
  insert into public.convites (viagem_id, codigo, papel, criado_por_id)
  values ('22222222-0000-0000-0000-000000000001', 'TESTE-LEITOR', 'leitor', 'a0000000-0000-0000-0000-00000000000a')
$$, 'dona gera link de convite para leitor');

insert into public.convites (viagem_id, criado_por_id)
values ('22222222-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a');
select matches((select codigo from public.convites where codigo <> 'TESTE-LEITOR'),
               '^[A-Za-z0-9_-]{12}$', 'código de convite gerado tem 12 caracteres seguros para URL');
select is((select id from public.buscar_usuario_por_email(' BIA@exemplo.com ')),
          'b0000000-0000-0000-0000-00000000000b'::uuid, 'busca de usuário por e-mail exato');

-- ============================== BIA ======================================
reset role;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.viagens), 0, 'antes do convite, Bia não vê a viagem');
select is(public.aceitar_convite('TESTE-LEITOR'), '22222222-0000-0000-0000-000000000001'::uuid,
          'Bia aceita o convite');
select is((select count(*)::int from public.viagens), 1, 'depois do convite, Bia vê a viagem');
select is((select count(*)::int from public.gastos), 2, 'Bia vê todos os gastos da viagem');
select is((select count(*)::int from public.usuarios), 2, 'Bia vê o próprio perfil e o da Ana');

select throws_ok($$
  insert into public.gastos (viagem_id, categoria, valor, moeda, valor_brl)
  values ('22222222-0000-0000-0000-000000000001', 'outros', 10, 'BRL', 10)
$$, '42501', null, 'leitora não cria gastos');

update public.viagens set nome = 'invadido' where id = '22222222-0000-0000-0000-000000000001';
select is((select nome from public.viagens), 'Buenos Aires · teste', 'leitora não edita a viagem');

-- ============================== CARLOS ===================================
reset role;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.viagens), 0, 'quem não participa não vê a viagem');
select is((select count(*)::int from public.gastos), 0, 'quem não participa não vê os gastos');
select is((select count(*)::int from public.usuarios), 1, 'quem não participa só vê o próprio perfil');
select throws_ok($$ select public.aceitar_convite('TESTE-LEITOR') $$, 'P0001', null,
                 'convite já usado não serve para outra pessoa');

-- Ana adiciona Carlos como editor (adicionar direto exige amizade; ver 06)
reset role;
insert into public.amizades (solicitante_id, destinatario_id, status) values
  ('a0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-00000000000c', 'aceita');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$
  insert into public.viagem_participantes (viagem_id, usuario_id, papel)
  values ('22222222-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-00000000000c', 'editor')
$$, 'dona adiciona um editor');

reset role;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$
  update public.viagens set observacoes = 'Levar adaptador de tomada'
  where id = '22222222-0000-0000-0000-000000000001'
$$, 'editor edita as observações');
select throws_ok($$
  update public.viagens set arquivada = true where id = '22222222-0000-0000-0000-000000000001'
$$, '42501', null, 'editor não arquiva a viagem');
select throws_ok($$
  insert into public.viagem_participantes (viagem_id, usuario_id, papel)
  values ('22222222-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-00000000000c', 'dono')
$$, '42501', null, 'editor não se promove a dono');

-- ============================== VERIFICAÇÕES =============================
reset role;
select is((select count(*)::int from public.notificacoes_agendadas
           where viagem_id = '22222222-0000-0000-0000-000000000001'), 12,
          '3 participantes × (3 lembretes + 1 check-in)');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
update public.viagens set arquivada = true where id = '22222222-0000-0000-0000-000000000001';
update public.trechos set valor = null, valor_brl = null where id = '33333333-0000-0000-0000-000000000001';
select is((select count(*)::int from public.gastos where trecho_id is not null), 0,
          'tirar o valor do trecho apaga o gasto ligado');
reset role;
select is((select count(*)::int from public.notificacoes_agendadas
           where viagem_id = '22222222-0000-0000-0000-000000000001' and not enviada), 0,
          'viagem arquivada não tem lembretes pendentes');

select * from finish();
rollback;
