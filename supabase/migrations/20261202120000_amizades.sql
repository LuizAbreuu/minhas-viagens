-- =============================================================================
-- Amizades (PRD 3.8, fase 2)
--
-- Adicionar amigo: pelo e-mail exato ou pelo código de amigo que cada um vê
-- no Perfil. Não existe busca por nome, para não expor quem usa o app.
--
-- Pedido: pendente -> aceita ou recusada. Quem pediu nunca fica sabendo da
-- recusa: para ele o pedido continua "enviado". Se os dois pedirem um ao
-- outro, a amizade é aceita na hora.
--
-- O app não lê nem escreve a tabela direto: tudo passa pelas funções abaixo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Código de amigo: 8 caracteres sem os que se confundem (0/O, 1/I).
-- Guardado sem traço; o app mostra "K7QM-2XPA".
-- -----------------------------------------------------------------------------
create function public.gerar_codigo_amigo()
returns text language sql volatile set search_path = ''
as $$
  select string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 8)
$$;

-- Default volátil: cada usuário que já existe ganha um código diferente
alter table public.usuarios
  add column codigo_amigo text not null default public.gerar_codigo_amigo(),
  add constraint usuarios_codigo_amigo_unico unique (codigo_amigo);

-- O usuário edita o próprio perfil, mas não o e-mail nem o código
revoke update on public.usuarios from authenticated, anon;
grant  update (nome, foto_url, cidade_origem_id) on public.usuarios to authenticated;


-- -----------------------------------------------------------------------------
-- Tabela
-- -----------------------------------------------------------------------------
create type public.status_amizade as enum ('pendente', 'aceita', 'recusada');

create table public.amizades (
  id              uuid primary key default gen_random_uuid(),
  solicitante_id  uuid not null references public.usuarios on delete cascade,
  destinatario_id uuid not null references public.usuarios on delete cascade,
  status          public.status_amizade not null default 'pendente',
  criado_em       timestamptz not null default now(),
  respondido_em   timestamptz,
  constraint amizades_com_outra_pessoa check (solicitante_id <> destinatario_id)
);

-- Uma linha por par, não importa quem pediu
create unique index amizades_par_unico on public.amizades
  (least(solicitante_id, destinatario_id), greatest(solicitante_id, destinatario_id));
create index amizades_destinatario_idx on public.amizades (destinatario_id);

alter table public.amizades enable row level security;
-- Sem políticas: acesso só pelas funções security definer abaixo


-- -----------------------------------------------------------------------------
-- Regras de acesso
-- -----------------------------------------------------------------------------
create function public.sao_amigos(p_outro uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.amizades
    where status = 'aceita'
      and ((solicitante_id = auth.uid() and destinatario_id = p_outro)
        or (solicitante_id = p_outro and destinatario_id = auth.uid()))
  )
$$;

-- Amigos passam a ver o nome e a foto um do outro
drop policy usuarios_ler on public.usuarios;
create policy usuarios_ler on public.usuarios for select to authenticated
  using (id = auth.uid() or public.viaja_com(id) or public.sao_amigos(id));


-- -----------------------------------------------------------------------------
-- Funções chamadas pelo app (RPC)
-- -----------------------------------------------------------------------------

-- Encontrar alguém pelo código de amigo (aceita minúsculas, espaço e traço)
create function public.buscar_usuario_por_codigo(p_codigo text)
returns table (id uuid, nome text, foto_url text)
language sql stable security definer set search_path = ''
as $$
  select u.id, u.nome, u.foto_url
  from public.usuarios u
  where auth.uid() is not null
    and u.codigo_amigo = upper(regexp_replace(coalesce(p_codigo, ''), '[^a-zA-Z0-9]', '', 'g'))
    and u.id <> auth.uid()
$$;

-- Lista para a aba Amigos.
-- situacao: 'amigo' | 'recebido' (pedido para mim) | 'enviado' (pedido meu)
create function public.minhas_amizades()
returns table (id uuid, usuario_id uuid, nome text, foto_url text, situacao text, desde timestamptz)
language sql stable security definer set search_path = ''
as $$
  select a.id, u.id, u.nome, u.foto_url,
         case
           when a.status = 'aceita' then 'amigo'
           when a.destinatario_id = auth.uid() then 'recebido'
           else 'enviado'
         end,
         coalesce(a.respondido_em, a.criado_em)
  from public.amizades a
  join public.usuarios u
    on u.id = case when a.solicitante_id = auth.uid() then a.destinatario_id else a.solicitante_id end
  where (a.solicitante_id = auth.uid() or a.destinatario_id = auth.uid())
    -- quem recusou não vê mais o pedido; quem pediu continua vendo como enviado
    and not (a.status = 'recusada' and a.destinatario_id = auth.uid())
  order by u.nome
$$;

-- Pedir amizade. Devolve 'amigo' (se o outro já tinha pedido) ou 'enviado'.
create function public.pedir_amizade(p_usuario uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  a public.amizades;
begin
  if auth.uid() is null then
    raise exception 'É preciso estar logado' using errcode = '42501';
  end if;
  if p_usuario = auth.uid() then
    raise exception 'Você não pode adicionar a si mesmo' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.usuarios where id = p_usuario) then
    raise exception 'Usuário não encontrado' using errcode = 'P0002';
  end if;

  select * into a from public.amizades
  where least(solicitante_id, destinatario_id) = least(auth.uid(), p_usuario)
    and greatest(solicitante_id, destinatario_id) = greatest(auth.uid(), p_usuario)
  for update;

  if not found then
    insert into public.amizades (solicitante_id, destinatario_id) values (auth.uid(), p_usuario);
    return 'enviado';
  end if;

  if a.status = 'aceita' then
    return 'amigo';
  end if;

  -- O outro já tinha me pedido (mesmo que eu tenha recusado antes): aceita
  if a.destinatario_id = auth.uid() then
    update public.amizades set status = 'aceita', respondido_em = now() where id = a.id;
    return 'amigo';
  end if;

  -- Já pedi antes (pendente ou recusado): nada muda
  return 'enviado';
end $$;

-- Aceitar ou recusar um pedido recebido
create function public.responder_amizade(p_id uuid, p_aceitar boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.amizades
  set status = case when p_aceitar then 'aceita'::public.status_amizade else 'recusada' end,
      respondido_em = now()
  where id = p_id and destinatario_id = auth.uid() and status = 'pendente';

  if not found then
    raise exception 'Pedido não encontrado' using errcode = 'P0002';
  end if;
end $$;

-- Desfazer a amizade ou cancelar um pedido que eu enviei
create function public.desfazer_amizade(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.amizades
  where id = p_id
    and (
      (status = 'aceita' and auth.uid() in (solicitante_id, destinatario_id))
      or (status <> 'aceita' and solicitante_id = auth.uid())
    );

  if not found then
    raise exception 'Amizade não encontrada' using errcode = 'P0002';
  end if;
end $$;


revoke execute on function public.gerar_codigo_amigo() from public, anon, authenticated;
revoke execute on function public.buscar_usuario_por_codigo(text) from public, anon;
grant  execute on function public.buscar_usuario_por_codigo(text) to authenticated;
revoke execute on function public.minhas_amizades() from public, anon;
grant  execute on function public.minhas_amizades() to authenticated;
revoke execute on function public.pedir_amizade(uuid) from public, anon;
grant  execute on function public.pedir_amizade(uuid) to authenticated;
revoke execute on function public.responder_amizade(uuid, boolean) from public, anon;
grant  execute on function public.responder_amizade(uuid, boolean) to authenticated;
revoke execute on function public.desfazer_amizade(uuid) from public, anon;
grant  execute on function public.desfazer_amizade(uuid) to authenticated;
