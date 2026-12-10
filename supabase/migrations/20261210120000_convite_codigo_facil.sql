-- Convite por link (aba Sobre). O código também é digitado à mão no app
-- ("Entrar com código"), então passa a usar 10 caracteres sem os que se
-- confundem (0/O, 1/I), como o código de amigo. O app mostra "K7QM-2XPA-8N".
-- Convites antigos (12 caracteres seguros para URL) continuam valendo.

create function public.gerar_codigo_convite()
returns text language sql volatile set search_path = ''
as $$
  select string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 10)
$$;

alter table public.convites alter column codigo set default public.gerar_codigo_convite();

-- Aceita o código como foi digitado (minúsculas, traços, espaços).
-- Quem já participa da viagem só é levado até ela: o convite não é gasto
-- (ex.: o dono testando o próprio link).
create or replace function public.aceitar_convite(p_codigo text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  c public.convites;
begin
  if auth.uid() is null then
    raise exception 'É preciso estar logado' using errcode = '42501';
  end if;

  select * into c from public.convites
  where codigo = trim(coalesce(p_codigo, ''))
     or codigo = upper(regexp_replace(coalesce(p_codigo, ''), '[^a-zA-Z0-9]', '', 'g'))
  limit 1
  for update;
  if not found then
    raise exception 'Convite não encontrado' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.viagem_participantes
             where viagem_id = c.viagem_id and usuario_id = auth.uid()) then
    return c.viagem_id;
  end if;

  if c.usado_em is not null and c.usado_por_id is distinct from auth.uid() then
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
