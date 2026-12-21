-- =============================================================================
-- Notificações push (PRD 3.7)
--
-- A cada 5 minutos o pg_cron chama disparar_push(). Se houver lembrete vencido
-- (ou recibo do Expo para conferir), ela chama a Edge Function enviar-push, que:
--   1. reserva os lembretes (reservar_notificacoes), já com título e texto;
--   2. envia pelo serviço de push do Expo;
--   3. devolve à fila o que falhou por erro temporário;
--   4. depois de 15 min confere os recibos e apaga aparelhos desativados.
--
-- O cron só age quando o Vault tem 'push_project_url'. Sem isso (banco local e
-- CI), nada é enviado. O segredo entre banco e função é criado aqui mesmo.
-- =============================================================================

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'),
  'push_segredo',
  'Autentica a chamada do banco à Edge Function enviar-push'
);


-- -----------------------------------------------------------------------------
-- Aparelhos
-- -----------------------------------------------------------------------------

-- O token é do aparelho: se outra pessoa entrar nele, o token muda de dono.
-- Por isso não dá para ser um upsert com RLS.
create function public.registrar_dispositivo(p_token text, p_plataforma public.plataforma)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'É preciso estar logado' using errcode = '42501';
  end if;
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[^\]]+\]$' then
    raise exception 'Token de notificação inválido' using errcode = '22023';
  end if;

  insert into public.dispositivos (usuario_id, expo_push_token, plataforma)
  values (auth.uid(), p_token, p_plataforma)
  on conflict (expo_push_token) do update
    set usuario_id = excluded.usuario_id, plataforma = excluded.plataforma, atualizado_em = now();
end $$;


-- -----------------------------------------------------------------------------
-- Envios à espera do recibo do Expo
-- -----------------------------------------------------------------------------
create table public.envios_push (
  ticket_id       text primary key,
  expo_push_token text not null,
  criado_em       timestamptz not null default now()
);
alter table public.envios_push enable row level security;  -- sem política: só as funções
revoke all on public.envios_push from anon, authenticated;


-- -----------------------------------------------------------------------------
-- Texto dos avisos
-- -----------------------------------------------------------------------------
create function public.texto_notificacao(n public.notificacoes_agendadas)
returns table (titulo text, corpo text)
language plpgsql stable set search_path = ''
as $$
declare
  v_cidade text;
  t        record;
begin
  select c.nome into v_cidade
  from public.viagens v join public.cidades c on c.id = v.cidade_destino_id
  where v.id = n.viagem_id;

  -- Check-in: o voo do aviso. Véspera: a primeira partida dos próximos 2 dias.
  select tr.tipo::text as tipo,
         to_char(tr.partida_em at time zone co.fuso_horario, 'HH24"h"MI') as hora,
         coalesce(tmo.codigo, co.nome) as origem,
         coalesce(tmd.codigo, cd.nome) as destino
  into t
  from public.trechos tr
  join public.cidades co on co.id = tr.origem_cidade_id
  join public.cidades cd on cd.id = tr.destino_cidade_id
  left join public.terminais tmo on tmo.id = tr.origem_terminal_id
  left join public.terminais tmd on tmd.id = tr.destino_terminal_id
  where tr.viagem_id = n.viagem_id
    and case when n.tipo = 'checkin_voo' then tr.id = n.trecho_id
             else tr.partida_em > n.enviar_em and tr.partida_em < n.enviar_em + interval '48 hours' end
  order by tr.partida_em
  limit 1;

  case n.tipo
    when 'lembrete_30d' then
      titulo := 'Faltam 30 dias para ' || v_cidade || '!';
      corpo  := 'Que tal conferir o roteiro e as reservas?';
    when 'lembrete_7d' then
      titulo := 'Uma semana para ' || v_cidade || ' ✈️';
      corpo  := 'Confira passagens, hospedagem e documentos.';
    when 'lembrete_1d' then
      titulo := 'Amanhã é dia de ' || v_cidade || '!';
      corpo  := case
        when t.hora is null then 'Boa viagem! Seu roteiro está no app.'
        else case t.tipo when 'aviao' then 'Seu voo' when 'onibus' then 'Seu ônibus'
                         when 'trem' then 'Seu trem' else 'Sua viagem' end
             || ' sai às ' || t.hora || ' de ' || t.origem || '.'
      end;
    when 'checkin_voo' then
      titulo := 'Check-in do voo para ' || coalesce(t.destino, v_cidade);
      corpo  := 'O check-in online do seu voo'
                || coalesce(' das ' || t.hora || ' (' || t.origem || ' → ' || t.destino || ')', '')
                || ' já pode estar aberto.';
    else
      return;  -- tipos que ainda não são enviados
  end case;
  return next;
end $$;


-- -----------------------------------------------------------------------------
-- Fila: usada só pela Edge Function (service_role)
-- -----------------------------------------------------------------------------

-- Tira da fila os avisos vencidos e devolve as mensagens, uma por aparelho.
-- Quem desligou o tipo ou não tem aparelho sai da fila sem mensagem. Aviso com
-- mais de 6 horas de atraso é descartado ("amanhã é dia" não pode chegar tarde).
-- jsonb, e não linhas, para não esbarrar no limite de linhas da API.
create function public.reservar_notificacoes(p_limite int default 300)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_mensagens jsonb;
begin
  update public.notificacoes_agendadas set enviada = true
  where not enviada and enviar_em < now() - interval '6 hours';

  with vencidas as (
    select id from public.notificacoes_agendadas
    where not enviada and enviar_em <= now()
    order by enviar_em
    limit p_limite
    for update skip locked
  ), reservadas as (
    update public.notificacoes_agendadas n set enviada = true, enviada_em = now()
    from vencidas where n.id = vencidas.id
    returning n.*
  )
  select jsonb_agg(jsonb_build_object(
           'id', r.id, 'token', d.expo_push_token, 'viagem_id', r.viagem_id,
           'titulo', x.titulo, 'corpo', x.corpo))
  into v_mensagens
  from reservadas r
  join public.dispositivos d on d.usuario_id = r.usuario_id
  cross join lateral public.texto_notificacao(r::public.notificacoes_agendadas) x
  where not exists (select 1 from public.preferencias_notificacao p
                    where p.usuario_id = r.usuario_id and p.tipo = r.tipo and not p.ativo);

  return coalesce(v_mensagens, '[]'::jsonb);
end $$;

-- Erro temporário (rede, 429, 5xx): tenta de novo na próxima rodada
create function public.devolver_notificacoes(p_ids uuid[])
returns void language sql security definer set search_path = ''
as $$
  update public.notificacoes_agendadas set enviada = false, enviada_em = null where id = any(p_ids)
$$;

-- p_envios: [{"ticket": "...", "token": "..."}]
create function public.registrar_envios_push(p_envios jsonb)
returns void language sql security definer set search_path = ''
as $$
  insert into public.envios_push (ticket_id, expo_push_token)
  select e->>'ticket', e->>'token' from jsonb_array_elements(p_envios) e
  on conflict do nothing
$$;

-- O Expo recomenda conferir depois de 15 min e guarda os recibos por 24 h
create function public.envios_push_a_conferir()
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.envios_push where criado_em < now() - interval '24 hours';
  return (
    select coalesce(jsonb_agg(jsonb_build_object('ticket', e.ticket_id, 'token', e.expo_push_token)), '[]'::jsonb)
    from (select * from public.envios_push
          where criado_em < now() - interval '15 minutes'
          order by criado_em limit 900) e
  );
end $$;

create function public.concluir_envios_push(p_tickets text[], p_tokens_invalidos text[])
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.envios_push where ticket_id = any(p_tickets);
  delete from public.dispositivos where expo_push_token = any(p_tokens_invalidos);
end $$;

create function public.conferir_segredo_push(p_segredo text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from vault.decrypted_secrets
                 where name = 'push_segredo' and decrypted_secret = p_segredo)
$$;


-- -----------------------------------------------------------------------------
-- Cron
-- -----------------------------------------------------------------------------
create function public.disparar_push()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_url     text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_project_url');
  v_segredo text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_segredo');
begin
  if v_url is null or v_segredo is null then
    return;
  end if;
  if not exists (select 1 from public.notificacoes_agendadas where not enviada and enviar_em <= now())
     and not exists (select 1 from public.envios_push where criado_em < now() - interval '15 minutes') then
    return;
  end if;

  perform net.http_post(
    url := v_url || '/functions/v1/enviar-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-segredo', v_segredo),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end $$;

select cron.schedule('enviar-push', '*/5 * * * *', 'select public.disparar_push()');


-- -----------------------------------------------------------------------------
-- Permissões
-- -----------------------------------------------------------------------------
revoke execute on function public.registrar_dispositivo(text, public.plataforma) from public, anon;
grant  execute on function public.registrar_dispositivo(text, public.plataforma) to authenticated;

revoke execute on function public.texto_notificacao(public.notificacoes_agendadas) from public, anon, authenticated;
revoke execute on function public.reservar_notificacoes(int)                from public, anon, authenticated;
revoke execute on function public.devolver_notificacoes(uuid[])             from public, anon, authenticated;
revoke execute on function public.registrar_envios_push(jsonb)              from public, anon, authenticated;
revoke execute on function public.envios_push_a_conferir()                  from public, anon, authenticated;
revoke execute on function public.concluir_envios_push(text[], text[])      from public, anon, authenticated;
revoke execute on function public.conferir_segredo_push(text)               from public, anon, authenticated;
revoke execute on function public.disparar_push()                           from public, anon, authenticated;

grant execute on function public.reservar_notificacoes(int)           to service_role;
grant execute on function public.devolver_notificacoes(uuid[])        to service_role;
grant execute on function public.registrar_envios_push(jsonb)         to service_role;
grant execute on function public.envios_push_a_conferir()             to service_role;
grant execute on function public.concluir_envios_push(text[], text[]) to service_role;
grant execute on function public.conferir_segredo_push(text)          to service_role;
