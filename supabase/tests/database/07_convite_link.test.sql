-- Testes do convite por link / código.
-- Rodar com: npx supabase test db
-- Cenário: Ana é dona; Bruno entra pelo código; Caio tenta reusar;
-- Dani é leitora e não gera convite.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000001', 'ana@exemplo.com',   '{"full_name":"Ana"}'),
  ('b2000000-0000-0000-0000-000000000002', 'bruno@exemplo.com', '{"full_name":"Bruno"}'),
  ('c3000000-0000-0000-0000-000000000003', 'caio@exemplo.com',  '{"full_name":"Caio"}'),
  ('d4000000-0000-0000-0000-000000000004', 'dani@exemplo.com',  '{"full_name":"Dani"}');

insert into public.cidades (id, place_id_externo, nome, estado, pais, pais_codigo, fuso_horario, lat, lng) values
  ('55555555-0000-0000-0000-000000000001', 'osm:R1', 'Recife', 'PE', 'Brasil', 'BR', 'America/Recife', -8.05, -34.88);
insert into public.viagens (id, dono_id, nome, cidade_destino_id, data_ida, data_volta) values
  ('66666666-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Recife',
   '55555555-0000-0000-0000-000000000001', current_date + 20, current_date + 25);
insert into public.viagem_participantes (viagem_id, usuario_id, papel) values
  ('66666666-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000004', 'leitor');

-- ============================== ANA (dona) ================================
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$
  insert into public.convites (viagem_id, papel, criado_por_id) values
    ('66666666-0000-0000-0000-000000000001', 'leitor', 'a1000000-0000-0000-0000-000000000001'),
    ('66666666-0000-0000-0000-000000000001', 'editor', 'a1000000-0000-0000-0000-000000000001')
$$, 'dona gera dois convites');
select ok((select bool_and(codigo ~ '^[2-9A-HJ-NP-Z]{10}$') from public.convites),
          'códigos com 10 caracteres fáceis de digitar');

reset role;
update public.convites set codigo = 'ABCDEFGH23' where papel = 'leitor';
update public.convites set codigo = 'ZZZZZZZZ22' where papel = 'editor';
insert into public.convites (viagem_id, codigo, papel, criado_por_id, expira_em) values
  ('66666666-0000-0000-0000-000000000001', 'VENCIDO222', 'leitor', 'a1000000-0000-0000-0000-000000000001', now() - interval '1 day'),
  ('66666666-0000-0000-0000-000000000001', 'Ant1go-Url_', 'leitor', 'a1000000-0000-0000-0000-000000000001', now() + interval '1 day');
set local role authenticated;

select is(public.aceitar_convite('abcd-efgh-23'), '66666666-0000-0000-0000-000000000001'::uuid,
          'dona usa o próprio código e só é levada à viagem');
select ok((select usado_em is null from public.convites where codigo = 'ABCDEFGH23'),
          'quem já participa não gasta o convite');

-- ============================== DANI (leitora) ============================
select set_config('request.jwt.claims', '{"sub":"d4000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select throws_ok($$
  insert into public.convites (viagem_id, papel, criado_por_id)
  values ('66666666-0000-0000-0000-000000000001', 'editor', 'd4000000-0000-0000-0000-000000000004')
$$, '42501', null, 'leitora não gera convite');
select is((select count(*)::int from public.convites), 0, 'leitora não vê os convites');

-- ============================== BRUNO =====================================
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.aceitar_convite('NAOEXISTE2') $$, 'P0002', null, 'código inexistente');
select throws_ok($$ select public.aceitar_convite('vencido-222') $$, 'P0001', null, 'convite vencido');
select is(public.aceitar_convite(' abcd efgh 23 '), '66666666-0000-0000-0000-000000000001'::uuid,
          'Bruno entra com o código digitado em minúsculas e com espaços');
select is((select papel::text from public.viagem_participantes where usuario_id = auth.uid()), 'leitor',
          'Bruno entra com o papel do convite');
select is(public.aceitar_convite('ABCDEFGH23'), '66666666-0000-0000-0000-000000000001'::uuid,
          'usar de novo o mesmo código só leva à viagem');

-- ============================== CAIO ======================================
select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select throws_ok($$ select public.aceitar_convite('ABCDEFGH23') $$, 'P0001', null, 'convite usado não serve para outro');
select is(public.aceitar_convite('Ant1go-Url_'), '66666666-0000-0000-0000-000000000001'::uuid,
          'código antigo (12 caracteres de URL) continua valendo');

-- ============================== ANA: cancela =============================
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
delete from public.convites where codigo = 'ZZZZZZZZ22';
reset role;
select is((select count(*)::int from public.convites where codigo = 'ZZZZZZZZ22'), 0, 'dona cancela um convite');

select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.aceitar_convite('ZZZZZZZZ22') $$, 'P0002', null, 'convite cancelado não serve mais');

select * from finish();
rollback;
