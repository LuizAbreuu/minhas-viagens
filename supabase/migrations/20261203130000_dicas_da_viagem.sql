-- =============================================================================
-- Dicas dos amigos dentro da viagem (PRD 3.8, "Como as dicas chegam")
--
-- Uma chamada traz, para a cidade de destino da viagem:
-- - as dicas dos amigos de quem está olhando;
-- - se ele salvou a dica nesta viagem (quero_ir / fui) e se recomenda;
-- - o selo "Fui e recomendo": quem, entre ele e os amigos dele, foi e
--   recomendou (em qualquer viagem). Quem não é amigo não aparece.
--
-- security definer porque o selo lê dicas_salvas de outras viagens; as
-- regras de visibilidade são repetidas aqui dentro.
-- =============================================================================
create function public.dicas_da_viagem(p_viagem uuid)
returns table (
  id uuid, autor_id uuid, autor_nome text, titulo text, descricao text,
  categoria public.categoria_dica, faixa_preco smallint, criado_em timestamptz,
  salva public.status_dica_salva, recomendo boolean, recomendado_por text[]
)
language sql stable security definer set search_path = ''
as $$
  select d.id, d.autor_id, u.nome, d.titulo, d.descricao, d.categoria, d.faixa_preco, d.criado_em,
         minha.status, minha.recomendo,
         coalesce((
           select array_agg(distinct case when r.id = auth.uid() then 'Você' else r.nome end)
           from public.dicas_salvas ds
           join public.usuarios r on r.id = ds.usuario_id
           where ds.dica_id = d.id and ds.recomendo
             and (r.id = auth.uid() or public.sao_amigos(r.id))
         ), '{}')
  from public.viagens v
  join public.dicas d on d.cidade_id = v.cidade_destino_id
  join public.usuarios u on u.id = d.autor_id
  left join public.dicas_salvas minha
    on minha.dica_id = d.id and minha.viagem_id = v.id and minha.usuario_id = auth.uid()
  where v.id = p_viagem
    and public.participa(p_viagem)
    and d.visibilidade = 'amigos'
    and public.sao_amigos(d.autor_id)
  order by (minha.status is null), d.criado_em desc
$$;

revoke execute on function public.dicas_da_viagem(uuid) from public, anon;
grant  execute on function public.dicas_da_viagem(uuid) to authenticated;
