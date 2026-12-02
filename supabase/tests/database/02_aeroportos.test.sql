-- Testes da base de aeroportos e da busca buscar_aeroportos().
-- Rodar com: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('d0000000-0000-0000-0000-00000000000d', 'dani@exemplo.com', '{"full_name":"Dani"}');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
set local role authenticated;

insert into public.cidades (id, place_id_externo, nome, estado, pais, pais_codigo, fuso_horario, lat, lng) values
  ('44444444-0000-0000-0000-000000000001', 'osm:teste-sp', 'São Paulo', 'São Paulo', 'Brasil', 'BR', 'America/Sao_Paulo', -23.55, -46.63),
  ('44444444-0000-0000-0000-000000000002', 'osm:teste-bh', 'Belo Horizonte', 'Minas Gerais', 'Brasil', 'BR', 'America/Sao_Paulo', -19.92, -43.94);

-- Base -------------------------------------------------------------------
select is((select count(*)::int from public.terminais where origem = 'base' and tipo = 'aeroporto'), 4008,
          'base tem os 4.008 aeroportos com voo comercial e código IATA');
select is((select municipio from public.terminais where codigo = 'GRU'), 'São Paulo', 'GRU está na base');

select throws_ok($$
  insert into public.terminais (tipo, origem, codigo, nome, pais_codigo, lat, lng, criado_por_id)
  values ('aeroporto', 'base', 'XYZ', 'Falso', 'BR', 0, 0, 'd0000000-0000-0000-0000-00000000000d')
$$, '42501', null, 'usuário não cadastra aeroporto na base');

select throws_ok($$
  insert into public.terminais (tipo, nome, origem, criado_por_id)
  values ('rodoviaria', 'Sem cidade', 'usuario', 'd0000000-0000-0000-0000-00000000000d')
$$, '23514', null, 'terminal do usuário continua exigindo cidade');

-- Busca sem texto: os mais próximos da cidade -------------------------------
select ok((select array_agg(codigo) from public.buscar_aeroportos('', '44444444-0000-0000-0000-000000000001'))
          @> array['CGH', 'GRU', 'VCP'],
          'sem texto: CGH, GRU e VCP aparecem para São Paulo');
select is((select codigo from public.buscar_aeroportos('', '44444444-0000-0000-0000-000000000001') limit 1), 'CGH',
          'sem texto: o mais perto (Congonhas) vem primeiro');
select ok((select bool_and(distancia_km <= 200) from public.buscar_aeroportos('', '44444444-0000-0000-0000-000000000001')),
          'sem texto: só aeroportos até 200 km');
select ok((select array_agg(codigo) from public.buscar_aeroportos('', '44444444-0000-0000-0000-000000000002'))
          @> array['CNF'],
          'Belo Horizonte acha Confins (CNF), a 30 km do centro');

-- Busca com texto ----------------------------------------------------------
select is((select codigo from public.buscar_aeroportos('gru', '44444444-0000-0000-0000-000000000001') limit 1), 'GRU',
          'código exato vem primeiro, sem diferenciar maiúsculas');
select is((select codigo from public.buscar_aeroportos('eze', '44444444-0000-0000-0000-000000000001') limit 1), 'EZE',
          'aeroporto longe da cidade também é encontrado pelo código');
select ok((select array_agg(codigo) from public.buscar_aeroportos('guarulhos', '44444444-0000-0000-0000-000000000001'))
          @> array['GRU'], 'busca pelo nome');
select ok((select array_agg(codigo) from public.buscar_aeroportos('sao paulo', '44444444-0000-0000-0000-000000000001'))
          @> array['GRU', 'CGH'], 'busca pelo município sem acento');
select is((select count(*)::int from public.buscar_aeroportos('naoexiste', '44444444-0000-0000-0000-000000000001')), 0,
          'texto sem correspondência não devolve nada');

-- Terminal digitado pelo usuário aparece para a cidade dele -----------------
insert into public.terminais (tipo, nome, cidade_id, origem, criado_por_id)
values ('aeroporto', 'Campo de Marte', '44444444-0000-0000-0000-000000000001', 'usuario',
        'd0000000-0000-0000-0000-00000000000d');
select ok((select array_agg(nome) from public.buscar_aeroportos('', '44444444-0000-0000-0000-000000000001'))
          @> array['Campo de Marte'], 'terminal cadastrado pelo usuário entra na lista da cidade');

select * from finish();
rollback;
