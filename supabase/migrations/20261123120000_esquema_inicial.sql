-- =============================================================================
-- Minhas Viagens — esquema inicial (Fase 1 / MVP)
-- Base: PRD v0.3 (23/11/2026), seção 5
--
-- Fora desta migração (entram nas fases seguintes): amizades, dicas,
-- dicas_salvas e a leitura de gastos por amigos (gastos_visiveis_amigos).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.papel_viagem   as enum ('dono', 'editor', 'leitor');
create type public.tipo_terminal  as enum ('aeroporto', 'rodoviaria', 'estacao');
create type public.origem_terminal as enum ('base', 'usuario');
create type public.tipo_trecho    as enum ('aviao', 'onibus', 'carro', 'trem', 'outro');
create type public.categoria_gasto as enum (
  'passagem', 'hospedagem', 'alimentacao', 'transporte_local', 'passeios', 'compras', 'outros'
);
create type public.plataforma     as enum ('ios', 'android');
create type public.tipo_notificacao as enum (
  'lembrete_30d', 'lembrete_7d', 'lembrete_1d', 'checkin_voo',
  'dicas_amigos', 'fim_viagem'   -- os dois últimos são da fase 2
);


-- -----------------------------------------------------------------------------
-- Lugares
-- -----------------------------------------------------------------------------
create table public.cidades (
  id               uuid primary key default gen_random_uuid(),
  place_id_externo text not null unique,          -- ex.: "osm:R298470" (Photon)
  nome             text not null,
  estado           text,
  pais             text not null,
  pais_codigo      char(2) not null,              -- ISO 3166-1 alfa-2
  fuso_horario     text not null,                 -- IANA, ex.: America/Sao_Paulo (o Photon não
                                                  -- informa; o app calcula pelo lat/lng)
  lat              double precision not null,
  lng              double precision not null,
  criado_em        timestamptz not null default now()
);
create index cidades_nome_idx on public.cidades using btree (lower(nome));

create function public.cidades_validar_fuso()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.fuso_horario) then
    raise exception 'Fuso horário inválido: %', new.fuso_horario using errcode = '22023';
  end if;
  return new;
end $$;

create trigger cidades_fuso
  before insert or update of fuso_horario on public.cidades
  for each row execute function public.cidades_validar_fuso();

create table public.terminais (
  id            uuid primary key default gen_random_uuid(),
  tipo          public.tipo_terminal not null,
  codigo        text,                             -- IATA (GRU) quando existir
  nome          text not null,
  cidade_id     uuid not null references public.cidades on delete cascade,
  origem        public.origem_terminal not null default 'usuario',
  criado_por_id uuid references auth.users on delete set null,
  criado_em     timestamptz not null default now()
);
create unique index terminais_codigo_unico on public.terminais (tipo, upper(codigo)) where codigo is not null;
create unique index terminais_nome_unico on public.terminais (cidade_id, tipo, lower(nome));
create index terminais_cidade_idx on public.terminais (cidade_id);


-- -----------------------------------------------------------------------------
-- Usuários
-- -----------------------------------------------------------------------------
create table public.usuarios (
  id               uuid primary key references auth.users on delete cascade,
  nome             text not null default '',
  email            text,
  foto_url         text,
  cidade_origem_id uuid references public.cidades on delete set null,
  criado_em        timestamptz not null default now()
);

create table public.dispositivos (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null references public.usuarios on delete cascade,
  expo_push_token text not null unique,
  plataforma      public.plataforma not null,
  atualizado_em   timestamptz not null default now()
);
create index dispositivos_usuario_idx on public.dispositivos (usuario_id);

-- Só guarda o que o usuário DESLIGOU ou religou; sem linha = ligado.
create table public.preferencias_notificacao (
  usuario_id uuid not null references public.usuarios on delete cascade,
  tipo       public.tipo_notificacao not null,
  ativo      boolean not null default true,
  primary key (usuario_id, tipo)
);


-- -----------------------------------------------------------------------------
-- Viagens
-- -----------------------------------------------------------------------------
create table public.viagens (
  id                     uuid primary key default gen_random_uuid(),
  dono_id                uuid not null references public.usuarios on delete cascade,
  nome                   text not null,
  cidade_destino_id      uuid not null references public.cidades,
  data_ida               date not null,
  data_volta             date not null,
  observacoes            text,
  arquivada              boolean not null default false,
  gastos_visiveis_amigos boolean not null default false,   -- usado a partir da fase 3
  criado_em              timestamptz not null default now(),
  constraint viagens_datas check (data_volta >= data_ida)
);
create index viagens_dono_idx on public.viagens (dono_id);
create index viagens_cidade_idx on public.viagens (cidade_destino_id);

create table public.viagem_participantes (
  viagem_id  uuid not null references public.viagens on delete cascade,
  usuario_id uuid not null references public.usuarios on delete cascade,
  papel      public.papel_viagem not null,
  entrou_em  timestamptz not null default now(),
  primary key (viagem_id, usuario_id)
);
create index viagem_participantes_usuario_idx on public.viagem_participantes (usuario_id);
-- No máximo um dono por viagem
create unique index viagem_participantes_um_dono on public.viagem_participantes (viagem_id) where papel = 'dono';

create table public.convites (
  id            uuid primary key default gen_random_uuid(),
  viagem_id     uuid not null references public.viagens on delete cascade,
  -- 12 caracteres seguros para URL
  codigo        text not null unique
                default translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_'),
  papel         public.papel_viagem not null default 'editor',
  criado_por_id uuid not null references public.usuarios on delete cascade,
  criado_em     timestamptz not null default now(),
  expira_em     timestamptz not null default now() + interval '14 days',
  usado_por_id  uuid references public.usuarios on delete set null,
  usado_em      timestamptz,
  constraint convites_papel check (papel in ('editor', 'leitor'))
);
create index convites_viagem_idx on public.convites (viagem_id);


-- -----------------------------------------------------------------------------
-- Trechos, hospedagens e gastos
--
-- Trecho e hospedagem guardam o próprio valor. Um gatilho cria/atualiza/apaga o
-- gasto ligado (PRD 3.3/3.4: o gasto só é editado pelo item de origem).
-- Regras de moeda, iguais nas três tabelas:
--   moeda = 'BRL'  -> cotacao nula e valor_brl = valor
--   moeda <> 'BRL' -> cotacao e cotacao_data obrigatórias (PTAX)
--   milhas preenchido -> valor = taxas pagas
-- -----------------------------------------------------------------------------
create table public.trechos (
  id                  uuid primary key default gen_random_uuid(),
  viagem_id           uuid not null references public.viagens on delete cascade,
  tipo                public.tipo_trecho not null,
  origem_cidade_id    uuid not null references public.cidades,
  destino_cidade_id   uuid not null references public.cidades,
  origem_terminal_id  uuid references public.terminais,
  destino_terminal_id uuid references public.terminais,
  partida_em          timestamptz not null,
  chegada_em          timestamptz,
  companhia           text,
  numero              text,
  codigo_reserva      text,
  -- valor (opcional; se preenchido, vira gasto de Passagem)
  valor               numeric(12,2),
  moeda               char(3) not null default 'BRL',
  cotacao             numeric(14,6),
  cotacao_data        date,
  valor_brl           numeric(12,2),
  milhas              integer,
  data_compra         date,
  pago_por_id         uuid references public.usuarios on delete set null,
  qtd_pessoas         smallint not null default 1,
  criado_por_id       uuid references public.usuarios on delete set null default auth.uid(),
  criado_em           timestamptz not null default now(),
  constraint trechos_chegada check (chegada_em is null or chegada_em >= partida_em),
  constraint trechos_valor check (valor is null or (valor >= 0 and valor_brl is not null and data_compra is not null)),
  constraint trechos_moeda check (
    (moeda = 'BRL' and cotacao is null and (valor is null or valor_brl = valor))
    or (moeda <> 'BRL' and (valor is null or (cotacao > 0 and cotacao_data is not null)))
  ),
  constraint trechos_milhas check (milhas is null or milhas > 0),
  constraint trechos_qtd check (qtd_pessoas >= 1)
);
create index trechos_viagem_idx on public.trechos (viagem_id, partida_em);

create table public.hospedagens (
  id             uuid primary key default gen_random_uuid(),
  viagem_id      uuid not null references public.viagens on delete cascade,
  nome           text not null,
  endereco       text,
  checkin        date not null,
  checkout       date not null,
  codigo_reserva text,
  link           text,
  valor          numeric(12,2),
  moeda          char(3) not null default 'BRL',
  cotacao        numeric(14,6),
  cotacao_data   date,
  valor_brl      numeric(12,2),
  milhas         integer,                         -- pontos de programa de fidelidade
  data_compra    date,
  pago_por_id    uuid references public.usuarios on delete set null,
  qtd_pessoas    smallint not null default 1,
  criado_por_id  uuid references public.usuarios on delete set null default auth.uid(),
  criado_em      timestamptz not null default now(),
  constraint hospedagens_datas check (checkout > checkin),
  constraint hospedagens_valor check (valor is null or (valor >= 0 and valor_brl is not null and data_compra is not null)),
  constraint hospedagens_moeda check (
    (moeda = 'BRL' and cotacao is null and (valor is null or valor_brl = valor))
    or (moeda <> 'BRL' and (valor is null or (cotacao > 0 and cotacao_data is not null)))
  ),
  constraint hospedagens_milhas check (milhas is null or milhas > 0),
  constraint hospedagens_qtd check (qtd_pessoas >= 1)
);
create index hospedagens_viagem_idx on public.hospedagens (viagem_id, checkin);

create table public.gastos (
  id            uuid primary key default gen_random_uuid(),
  viagem_id     uuid not null references public.viagens on delete cascade,
  categoria     public.categoria_gasto not null,
  descricao     text,
  valor         numeric(12,2) not null,
  moeda         char(3) not null default 'BRL',
  cotacao       numeric(14,6),
  cotacao_data  date,
  valor_brl     numeric(12,2) not null,
  milhas        integer,
  data_compra   date not null default current_date,
  pago_por_id   uuid references public.usuarios on delete set null,
  qtd_pessoas   smallint not null default 1,
  criado_por_id uuid references public.usuarios on delete set null default auth.uid(),
  trecho_id     uuid unique references public.trechos on delete cascade,
  hospedagem_id uuid unique references public.hospedagens on delete cascade,
  criado_em     timestamptz not null default now(),
  constraint gastos_valor check (valor >= 0 and valor_brl >= 0),
  constraint gastos_moeda check (
    (moeda = 'BRL' and cotacao is null and valor_brl = valor)
    or (moeda <> 'BRL' and cotacao > 0 and cotacao_data is not null)
  ),
  constraint gastos_milhas check (milhas is null or milhas > 0),
  constraint gastos_qtd check (qtd_pessoas >= 1),
  constraint gastos_uma_origem check (trecho_id is null or hospedagem_id is null)
);
create index gastos_viagem_idx on public.gastos (viagem_id, data_compra);


-- -----------------------------------------------------------------------------
-- Notificações agendadas (lidas por pg_cron + Edge Function)
-- O texto é montado na hora do envio, e a preferência do usuário é checada lá.
-- -----------------------------------------------------------------------------
create table public.notificacoes_agendadas (
  id         uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios on delete cascade,
  viagem_id  uuid not null references public.viagens on delete cascade,
  trecho_id  uuid references public.trechos on delete cascade,
  tipo       public.tipo_notificacao not null,
  enviar_em  timestamptz not null,
  enviada    boolean not null default false,
  enviada_em timestamptz
);
create index notificacoes_pendentes_idx on public.notificacoes_agendadas (enviar_em) where not enviada;


-- =============================================================================
-- Funções de apoio às regras de acesso
-- security definer evita recursão de RLS ao consultar viagem_participantes.
-- =============================================================================
create function public.papel_na_viagem(p_viagem uuid)
returns public.papel_viagem
language sql stable security definer set search_path = ''
as $$
  select papel from public.viagem_participantes
  where viagem_id = p_viagem and usuario_id = auth.uid()
$$;

create function public.participa(p_viagem uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select public.papel_na_viagem(p_viagem) is not null $$;

create function public.pode_editar(p_viagem uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.papel_na_viagem(p_viagem) in ('dono', 'editor'), false) $$;

create function public.eh_dono(p_viagem uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.papel_na_viagem(p_viagem) = 'dono', false) $$;

-- O usuário atual e p_outro estão juntos em alguma viagem?
create function public.viaja_com(p_outro uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.viagem_participantes a
    join public.viagem_participantes b on b.viagem_id = a.viagem_id
    where a.usuario_id = auth.uid() and b.usuario_id = p_outro
  )
$$;


-- =============================================================================
-- Gatilhos
-- =============================================================================

-- Novo usuário no Auth -> linha em usuarios
create function public.criar_usuario()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.usuarios (id, email, nome, foto_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_usuario();


-- Nova viagem -> o criador vira dono e participante
create function public.viagem_definir_dono()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.viagem_participantes (viagem_id, usuario_id, papel)
  values (new.id, new.dono_id, 'dono');
  return new;
end $$;

create trigger ao_criar_viagem
  after insert on public.viagens
  for each row execute function public.viagem_definir_dono();


-- Editor não pode mexer nos campos que são só do dono
create function public.viagem_proteger_campos_do_dono()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.eh_dono(old.id) then
    if new.arquivada is distinct from old.arquivada
       or new.gastos_visiveis_amigos is distinct from old.gastos_visiveis_amigos
       or new.dono_id is distinct from old.dono_id then
      raise exception 'Só o dono da viagem pode arquivar, compartilhar gastos ou trocar o dono'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger ao_editar_viagem
  before update on public.viagens
  for each row execute function public.viagem_proteger_campos_do_dono();


-- Trecho/hospedagem -> gasto ligado (cria, atualiza ou apaga)
create function public.sincronizar_gasto_de_origem()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_categoria public.categoria_gasto;
  v_descricao text;
  v_coluna    text;
begin
  if tg_table_name = 'trechos' then
    v_categoria := 'passagem';
    v_coluna    := 'trecho_id';
    v_descricao := concat_ws(' ', nullif(new.companhia, ''), nullif(new.numero, ''));
  else
    v_categoria := 'hospedagem';
    v_coluna    := 'hospedagem_id';
    v_descricao := new.nome;
  end if;

  if new.valor is null then
    execute format('delete from public.gastos where %I = $1', v_coluna) using new.id;
    return new;
  end if;

  execute format($q$
    insert into public.gastos as g
      (viagem_id, categoria, descricao, valor, moeda, cotacao, cotacao_data, valor_brl,
       milhas, data_compra, pago_por_id, qtd_pessoas, criado_por_id, %1$I)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    on conflict (%1$I) do update set
      descricao = excluded.descricao, valor = excluded.valor, moeda = excluded.moeda,
      cotacao = excluded.cotacao, cotacao_data = excluded.cotacao_data,
      valor_brl = excluded.valor_brl, milhas = excluded.milhas,
      data_compra = excluded.data_compra, pago_por_id = excluded.pago_por_id,
      qtd_pessoas = excluded.qtd_pessoas
  $q$, v_coluna)
  using new.viagem_id, v_categoria, nullif(v_descricao, ''), new.valor, new.moeda,
        new.cotacao, new.cotacao_data, new.valor_brl, new.milhas, new.data_compra,
        new.pago_por_id, new.qtd_pessoas, new.criado_por_id, new.id;

  return new;
end $$;

create trigger trecho_gasto
  after insert or update on public.trechos
  for each row execute function public.sincronizar_gasto_de_origem();

create trigger hospedagem_gasto
  after insert or update on public.hospedagens
  for each row execute function public.sincronizar_gasto_de_origem();


-- Agenda, para cada participante:
--   * lembretes 30/7/1 dia antes, às 9h no fuso da cidade de destino
--   * aviso de check-in online 24h antes de cada voo
-- Recalculado sempre que mudam datas, destino, participantes ou trechos.
create function public.agendar_lembretes(p_viagem uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.notificacoes_agendadas
  where viagem_id = p_viagem and not enviada
    and tipo in ('lembrete_30d', 'lembrete_7d', 'lembrete_1d', 'checkin_voo');

  insert into public.notificacoes_agendadas (usuario_id, viagem_id, trecho_id, tipo, enviar_em)
  select p.usuario_id, t.viagem_id, t.id, 'checkin_voo', t.partida_em - interval '24 hours'
  from public.trechos t
  join public.viagens v on v.id = t.viagem_id
  join public.viagem_participantes p on p.viagem_id = t.viagem_id
  where t.viagem_id = p_viagem
    and not v.arquivada
    and t.tipo = 'aviao'
    and t.partida_em - interval '24 hours' > now();

  insert into public.notificacoes_agendadas (usuario_id, viagem_id, tipo, enviar_em)
  select p.usuario_id, v.id, l.tipo,
         ((v.data_ida - l.dias) + time '09:00') at time zone c.fuso_horario
  from public.viagens v
  join public.cidades c on c.id = v.cidade_destino_id
  join public.viagem_participantes p on p.viagem_id = v.id
  cross join (values ('lembrete_30d'::public.tipo_notificacao, 30),
                     ('lembrete_7d', 7),
                     ('lembrete_1d', 1)) as l(tipo, dias)
  where v.id = p_viagem
    and not v.arquivada
    and ((v.data_ida - l.dias) + time '09:00') at time zone c.fuso_horario > now();
end $$;

create function public.lembretes_ao_mudar_viagem()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform public.agendar_lembretes(new.id);
  return new;
end $$;

create trigger viagem_lembretes
  after update of data_ida, cidade_destino_id, arquivada on public.viagens
  for each row execute function public.lembretes_ao_mudar_viagem();

create function public.lembretes_ao_mudar_participantes()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.notificacoes_agendadas
    where viagem_id = old.viagem_id and usuario_id = old.usuario_id and not enviada;
    return old;
  end if;
  perform public.agendar_lembretes(new.viagem_id);
  return new;
end $$;

-- Cobre também a viagem nova: o dono entra como participante logo após o insert
create trigger participantes_lembretes
  after insert or delete on public.viagem_participantes
  for each row execute function public.lembretes_ao_mudar_participantes();


create function public.lembretes_ao_mudar_viagem_do_trecho()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform public.agendar_lembretes(new.viagem_id);
  return new;
end $$;

-- Trecho de avião novo ou alterado -> reagenda o aviso de check-in
-- (trecho excluído: as notificações somem pelo on delete cascade)
create trigger trecho_checkin
  after insert or update of partida_em, tipo on public.trechos
  for each row execute function public.lembretes_ao_mudar_viagem_do_trecho();


-- =============================================================================
-- Funções chamadas pelo app (RPC)
-- =============================================================================

-- Entrar numa viagem pelo link de convite. Retorna o id da viagem.
create function public.aceitar_convite(p_codigo text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  c public.convites;
begin
  if auth.uid() is null then
    raise exception 'É preciso estar logado' using errcode = '42501';
  end if;

  select * into c from public.convites where codigo = p_codigo for update;
  if not found then
    raise exception 'Convite não encontrado' using errcode = 'P0002';
  end if;
  if c.usado_em is not null and c.usado_por_id <> auth.uid() then
    raise exception 'Este convite já foi usado' using errcode = 'P0001';
  end if;
  if c.expira_em < now() then
    raise exception 'Este convite expirou' using errcode = 'P0001';
  end if;

  insert into public.viagem_participantes (viagem_id, usuario_id, papel)
  values (c.viagem_id, auth.uid(), c.papel)
  on conflict (viagem_id, usuario_id) do nothing;

  update public.convites set usado_por_id = auth.uid(), usado_em = coalesce(usado_em, now())
  where id = c.id;

  return c.viagem_id;
end $$;

-- Convidar quem já tem conta: busca pelo e-mail exato (não lista usuários,
-- para não expor quem usa o app).
create function public.buscar_usuario_por_email(p_email text)
returns table (id uuid, nome text, foto_url text)
language sql stable security definer set search_path = ''
as $$
  select u.id, u.nome, u.foto_url
  from public.usuarios u
  where auth.uid() is not null
    and lower(u.email) = lower(trim(p_email))
    and u.id <> auth.uid()
$$;


-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.cidades                  enable row level security;
alter table public.terminais                enable row level security;
alter table public.usuarios                 enable row level security;
alter table public.dispositivos             enable row level security;
alter table public.preferencias_notificacao enable row level security;
alter table public.viagens                  enable row level security;
alter table public.viagem_participantes     enable row level security;
alter table public.convites                 enable row level security;
alter table public.trechos                  enable row level security;
alter table public.hospedagens              enable row level security;
alter table public.gastos                   enable row level security;
alter table public.notificacoes_agendadas   enable row level security;

-- Cidades e terminais: catálogo compartilhado. Qualquer usuário logado lê e
-- pode cadastrar (cache da busca do Photon / terminal digitado à mão).
create policy cidades_ler on public.cidades for select to authenticated using (true);
create policy cidades_criar on public.cidades for insert to authenticated with check (true);

create policy terminais_ler on public.terminais for select to authenticated using (true);
create policy terminais_criar on public.terminais for insert to authenticated
  with check (origem = 'usuario' and criado_por_id = auth.uid());

-- Usuários: vê a si mesmo e quem viaja junto; edita só a si mesmo
create policy usuarios_ler on public.usuarios for select to authenticated
  using (id = auth.uid() or public.viaja_com(id));
create policy usuarios_editar on public.usuarios for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Dispositivos e preferências: só o próprio usuário
create policy dispositivos_proprios on public.dispositivos for all to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy preferencias_proprias on public.preferencias_notificacao for all to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- Viagens (dono_id na leitura: o insert ... returning roda antes do gatilho
-- que cria o participante)
create policy viagens_ler on public.viagens for select to authenticated
  using (dono_id = auth.uid() or public.participa(id));
create policy viagens_criar on public.viagens for insert to authenticated
  with check (dono_id = auth.uid());
create policy viagens_editar on public.viagens for update to authenticated
  using (public.pode_editar(id)) with check (public.pode_editar(id));
create policy viagens_excluir on public.viagens for delete to authenticated
  using (public.eh_dono(id));

-- Participantes: todos da viagem veem; o dono gerencia; qualquer um pode sair
-- (menos o dono). A entrada por convite passa por aceitar_convite().
create policy participantes_ler on public.viagem_participantes for select to authenticated
  using (public.participa(viagem_id));
create policy participantes_adicionar on public.viagem_participantes for insert to authenticated
  with check (public.eh_dono(viagem_id) and papel <> 'dono');
create policy participantes_mudar_papel on public.viagem_participantes for update to authenticated
  using (public.eh_dono(viagem_id) and papel <> 'dono')
  with check (public.eh_dono(viagem_id) and papel <> 'dono');
create policy participantes_remover on public.viagem_participantes for delete to authenticated
  using (papel <> 'dono' and (public.eh_dono(viagem_id) or usuario_id = auth.uid()));

-- Convites: só o dono
create policy convites_dono on public.convites for all to authenticated
  using (public.eh_dono(viagem_id))
  with check (public.eh_dono(viagem_id) and criado_por_id = auth.uid());

-- Trechos e hospedagens: participantes leem; dono e editor escrevem
create policy trechos_ler on public.trechos for select to authenticated
  using (public.participa(viagem_id));
create policy trechos_escrever on public.trechos for insert to authenticated
  with check (public.pode_editar(viagem_id));
create policy trechos_editar on public.trechos for update to authenticated
  using (public.pode_editar(viagem_id)) with check (public.pode_editar(viagem_id));
create policy trechos_excluir on public.trechos for delete to authenticated
  using (public.pode_editar(viagem_id));

create policy hospedagens_ler on public.hospedagens for select to authenticated
  using (public.participa(viagem_id));
create policy hospedagens_escrever on public.hospedagens for insert to authenticated
  with check (public.pode_editar(viagem_id));
create policy hospedagens_editar on public.hospedagens for update to authenticated
  using (public.pode_editar(viagem_id)) with check (public.pode_editar(viagem_id));
create policy hospedagens_excluir on public.hospedagens for delete to authenticated
  using (public.pode_editar(viagem_id));

-- Gastos: todos os participantes veem todos os gastos. Gasto ligado a trecho ou
-- hospedagem não é escrito direto (só pelo gatilho, que ignora RLS).
create policy gastos_ler on public.gastos for select to authenticated
  using (public.participa(viagem_id));
create policy gastos_criar on public.gastos for insert to authenticated
  with check (public.pode_editar(viagem_id) and trecho_id is null and hospedagem_id is null);
create policy gastos_editar on public.gastos for update to authenticated
  using (public.pode_editar(viagem_id) and trecho_id is null and hospedagem_id is null)
  with check (public.pode_editar(viagem_id) and trecho_id is null and hospedagem_id is null);
create policy gastos_excluir on public.gastos for delete to authenticated
  using (public.pode_editar(viagem_id) and trecho_id is null and hospedagem_id is null);

-- Notificações: o usuário só lê as próprias; quem escreve é o servidor
create policy notificacoes_proprias on public.notificacoes_agendadas for select to authenticated
  using (usuario_id = auth.uid());


-- Funções internas não devem ser chamadas pelo app
revoke execute on function public.agendar_lembretes(uuid) from public, anon, authenticated;
revoke execute on function public.criar_usuario() from public, anon, authenticated;
revoke execute on function public.aceitar_convite(text) from public, anon;
grant  execute on function public.aceitar_convite(text) to authenticated;
revoke execute on function public.buscar_usuario_por_email(text) from public, anon;
grant  execute on function public.buscar_usuario_por_email(text) to authenticated;
