-- =============================================================================
-- Dicas de passeio (PRD 3.8, fase 2)
--
-- Toda dica é de uma cidade. Na fase 2 só existem dicas para amigos: quem vê
-- é o autor e os amigos dele (amizade aceita). O valor 'publica' já existe
-- para não precisar migrar depois, mas o app ainda não pode usar.
--
-- Foto e ponto no mapa são opcionais; as colunas já existem, a tela vem depois.
-- =============================================================================

create type public.categoria_dica as enum (
  'restaurante', 'passeio', 'praia', 'vida_noturna', 'compras', 'evite'
);
create type public.visibilidade_dica as enum ('amigos', 'publica');
create type public.status_dica_salva as enum ('quero_ir', 'fui');

create table public.dicas (
  id            uuid primary key default gen_random_uuid(),
  autor_id      uuid not null default auth.uid() references public.usuarios on delete cascade,
  cidade_id     uuid not null references public.cidades,
  titulo        text not null check (length(trim(titulo)) between 1 and 120),
  descricao     text check (length(descricao) <= 2000),
  categoria     public.categoria_dica not null,
  faixa_preco   smallint check (faixa_preco between 1 and 4),   -- $ a $$$$
  lat           double precision,
  lng           double precision,
  foto_url      text,
  visibilidade  public.visibilidade_dica not null default 'amigos',
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint dicas_ponto_completo check ((lat is null) = (lng is null))
);
create index dicas_cidade_idx on public.dicas (cidade_id);
create index dicas_autor_idx on public.dicas (autor_id);

create function public.tocar_atualizado_em()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

create trigger dicas_atualizado_em
  before update on public.dicas
  for each row execute function public.tocar_atualizado_em();

-- Dica salva numa viagem (vira item de "quero fazer"; depois "Fui e recomendo").
-- As telas chegam na próxima entrega.
create table public.dicas_salvas (
  dica_id    uuid not null references public.dicas on delete cascade,
  viagem_id  uuid not null references public.viagens on delete cascade,
  usuario_id uuid not null default auth.uid() references public.usuarios on delete cascade,
  status     public.status_dica_salva not null default 'quero_ir',
  recomendo  boolean,
  criado_em  timestamptz not null default now(),
  primary key (dica_id, viagem_id, usuario_id),
  constraint dicas_salvas_recomendo_so_quem_foi check (recomendo is null or status = 'fui')
);
create index dicas_salvas_viagem_idx on public.dicas_salvas (viagem_id);


-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.dicas        enable row level security;
alter table public.dicas_salvas enable row level security;

-- Dicas: o autor e os amigos dele leem; só o autor escreve
create policy dicas_ler on public.dicas for select to authenticated
  using (autor_id = auth.uid() or (visibilidade = 'amigos' and public.sao_amigos(autor_id)));
create policy dicas_criar on public.dicas for insert to authenticated
  with check (autor_id = auth.uid() and visibilidade = 'amigos');
create policy dicas_editar on public.dicas for update to authenticated
  using (autor_id = auth.uid())
  with check (autor_id = auth.uid() and visibilidade = 'amigos');
create policy dicas_excluir on public.dicas for delete to authenticated
  using (autor_id = auth.uid());

-- Dicas salvas: todos da viagem veem; cada um salva só dicas que consegue ver,
-- em viagens de que participa, e mexe só nas próprias
create policy dicas_salvas_ler on public.dicas_salvas for select to authenticated
  using (public.participa(viagem_id));
create policy dicas_salvas_criar on public.dicas_salvas for insert to authenticated
  with check (
    usuario_id = auth.uid()
    and public.participa(viagem_id)
    and exists (select 1 from public.dicas d where d.id = dica_id)
  );
create policy dicas_salvas_editar on public.dicas_salvas for update to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy dicas_salvas_excluir on public.dicas_salvas for delete to authenticated
  using (usuario_id = auth.uid());

revoke execute on function public.tocar_atualizado_em() from public, anon, authenticated;
