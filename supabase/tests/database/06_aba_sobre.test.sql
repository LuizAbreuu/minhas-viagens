-- Testes da aba Sobre: adicionar amigo, trocar papel, remover, sair,
-- editar, arquivar e excluir a viagem.
-- Rodar com: npx supabase test db
-- Cenário: Ana é dona; Bruno é amigo dela; Caio não é.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000001', 'ana@exemplo.com',   '{"full_name":"Ana"}'),
  ('b2000000-0000-0000-0000-000000000002', 'bruno@exemplo.com', '{"full_name":"Bruno"}'),
  ('c3000000-0000-0000-0000-000000000003', 'caio@exemplo.com',  '{"full_name":"Caio"}');

insert into public.amizades (solicitante_id, destinatario_id, status) values
  ('a1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'aceita');

insert into public.cidades (id, place_id_externo, nome, estado, pais, pais_codigo, fuso_horario, lat, lng) values
  ('55555555-0000-0000-0000-000000000001', 'osm:R1', 'Salvador', 'BA', 'Brasil', 'BR', 'America/Bahia', -12.97, -38.50);

insert into public.viagens (id, dono_id, nome, cidade_destino_id, data_ida, data_volta) values
  ('66666666-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Salvador',
   '55555555-0000-0000-0000-000000000001', current_date + 20, current_date + 25);

-- ============================== ANA (dona) ================================
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$
  insert into public.viagem_participantes (viagem_id, usuario_id, papel)
  values ('66666666-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'leitor')
$$, 'dona adiciona um amigo como leitor');
select throws_ok($$
  insert into public.viagem_participantes (viagem_id, usuario_id, papel)
  values ('66666666-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000003', 'editor')
$$, '42501', null, 'dona não adiciona quem não é amigo (só por link)');

update public.viagem_participantes set papel = 'editor'
where viagem_id = '66666666-0000-0000-0000-000000000001' and usuario_id = 'b2000000-0000-0000-0000-000000000002';
select is((select papel::text from public.viagem_participantes
           where usuario_id = 'b2000000-0000-0000-0000-000000000002'), 'editor', 'dona troca o papel para editor');

select throws_ok($$
  update public.viagem_participantes set papel = 'dono'
  where viagem_id = '66666666-0000-0000-0000-000000000001' and usuario_id = 'b2000000-0000-0000-0000-000000000002'
$$, '42501', null, 'papel não vira dono');

delete from public.viagem_participantes
where viagem_id = '66666666-0000-0000-0000-000000000001' and usuario_id = 'a1000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.viagem_participantes where papel = 'dono'), 1, 'dona não sai da própria viagem');

-- ============================== BRUNO (editor) ============================
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select lives_ok($$
  update public.viagens set nome = 'Salvador com Bruno', data_ida = current_date + 21, observacoes = 'Levar protetor'
  where id = '66666666-0000-0000-0000-000000000001'
$$, 'editor edita nome, datas e observações');
select throws_ok($$
  update public.viagens set arquivada = true where id = '66666666-0000-0000-0000-000000000001'
$$, '42501', null, 'editor não arquiva');

delete from public.viagens where id = '66666666-0000-0000-0000-000000000001';
select is((select count(*)::int from public.viagens), 1, 'editor não exclui a viagem');

-- O app usa delete ... returning para saber se a linha saiu mesmo
select results_eq($$
  delete from public.viagem_participantes
  where viagem_id = '66666666-0000-0000-0000-000000000001' and usuario_id = 'b2000000-0000-0000-0000-000000000002'
  returning usuario_id
$$, $$ values ('b2000000-0000-0000-0000-000000000002'::uuid) $$, 'editor sai e o returning devolve a linha');
select is((select count(*)::int from public.viagens), 0, 'depois de sair, não vê mais a viagem');

-- ============================== ANA ======================================
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok($$
  insert into public.viagem_participantes (viagem_id, usuario_id, papel)
  values ('66666666-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'leitor')
$$, 'dona adiciona o amigo de novo');
delete from public.viagem_participantes
where viagem_id = '66666666-0000-0000-0000-000000000001' and usuario_id = 'b2000000-0000-0000-0000-000000000002';
select is((select count(*)::int from public.viagem_participantes), 1, 'dona remove o participante');

update public.viagens set arquivada = true where id = '66666666-0000-0000-0000-000000000001';
select ok((select arquivada from public.viagens), 'dona arquiva');
update public.viagens set arquivada = false where id = '66666666-0000-0000-0000-000000000001';
select ok((select not arquivada from public.viagens), 'dona desarquiva');

delete from public.viagens where id = '66666666-0000-0000-0000-000000000001';
reset role;
select is((select count(*)::int from public.viagens), 0, 'dona exclui a viagem');
select is((select count(*)::int from public.viagem_participantes), 0, 'excluir leva os participantes junto');
select is((select count(*)::int from public.notificacoes_agendadas), 0, 'e os lembretes também');

select * from finish();
rollback;
