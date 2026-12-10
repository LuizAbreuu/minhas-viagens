-- Aba Sobre da viagem: o dono adiciona participantes direto só se forem
-- amigos dele. Quem não é amigo entra pelo link de convite (aceitar_convite,
-- security definer, não passa por esta política).
drop policy participantes_adicionar on public.viagem_participantes;

create policy participantes_adicionar on public.viagem_participantes for insert to authenticated
  with check (public.eh_dono(viagem_id) and papel <> 'dono' and public.sao_amigos(usuario_id));
