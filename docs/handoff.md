# Handoff — Minhas Viagens (09/12/2026)

Documento para retomar o trabalho numa sessão nova. Leia junto com o
[PRD.md](../PRD.md) e o [docs/telas-e-fluxos.md](telas-e-fluxos.md).

## Onde estamos

- **main** em `f582560` (merge do PR #6), limpa. Repositório: github.com/LuizAbreuu/minhas-viagens
- **Fase 1 (MVP):** login, viagens, roteiro (trechos e hospedagens), gastos com câmbio (PTAX) e base de aeroportos prontos e testados no celular. **Faltam:** aba Sobre, tela Início e notificações push.
- **Fase 2 (Social): completa.** Amizades (PR #3), dicas (PR #4), dicas dos amigos na viagem + "Fui e recomendo" + convite pós-viagem (PR #5).
- **CI (PR #6):** `.github/workflows/ci.yml` roda em todo PR e push na main: app (`npx expo customize tsconfig.json`, `tsc`, `expo lint`) e banco (Supabase CLI 3.5.0, `supabase db start`, `supabase test db`). Primeira execução passou. Sem CD, de propósito.
- **Supabase remoto** (projeto `jlcdtjijiedmleuvygve`): as 5 migrações estão aplicadas.

## Próximo passo combinado: aba Sobre da viagem

Arquivo: `mobile/src/app/(app)/viagem/[id].tsx` (abas Roteiro / Gastos / Dicas / Sobre). Hoje Sobre só lista participantes e papéis.

1. **Convidar:** papel "pode editar" (editor) ou "só visualiza" (leitor); por **link de convite** (compartilhamento do celular) ou escolhendo **um amigo** da lista de amizades. O banco já tem `convites` (código de 12 caracteres, expira em 14 dias, só o dono gerencia) e a RPC `aceitar_convite(p_codigo) → viagem_id`. Adicionar um amigo direto é `insert` em `viagem_participantes` (política: só o dono, papel ≠ dono).
2. **Abrir o link no app** e entrar na viagem; quem não tem conta se cadastra antes e cai na viagem. **Antes de codar, consultar a doc de deep linking do Expo SDK 58** (regra do `mobile/AGENTS.md`); no Expo Go o link tem limitações.
3. **Gerenciar participantes:** dono troca papel ou remove; quem não é dono pode sair (RLS já permite).
4. **Editar a viagem:** nome, datas, destino, observações.
5. **Arquivar e excluir:** arquivar só esconde (a aba Viagens já tem "Ver arquivadas"); excluir pede confirmação. Gatilho `viagem_proteger_campos_do_dono`: só o dono muda `arquivada`, `gastos_visiveis_amigos` e `dono_id`.

Depois: **tela Início** (próxima viagem, próximos compromissos, modo "em viagem" com + Gasto) e **notificações push** (lembretes já agendados em `notificacoes_agendadas`; falta registrar o dispositivo, pedir permissão e a função que envia; provavelmente exige development build/EAS).

## Pendências menores

- Dica salva na linha do tempo do roteiro (a dica não tem data; hoje fica em "Quero fazer").
- Avisos por push "3 amigos têm dicas para X" e "Como foi?" (hoje só dentro do app).
- "Esqueci minha senha" (precisa de SMTP, ex.: Resend). SMTP do Yahoo e do Gmail não funcionou antes.
- Foto e ponto no mapa nas dicas (colunas já existem).
- Nome definitivo e identidade visual; lista inicial de rodoviárias/estações.
- Fase 3 (histórico de preços com IPCA, card de resumo, compartilhar gastos com amigos) e fase 4 (extras).

## Stack e decisões que já valem

- **App:** Expo SDK 58, React Native 0.88, Expo Router (rotas em `mobile/src/app`), TypeScript. Componentes base em `mobile/src/components/ui.tsx`; libs por assunto em `mobile/src/lib/` (`viagens`, `roteiro`, `gastos`, `cambio`, `cidades`, `amigos`, `dicas`…). Sessão e perfil em `mobile/src/ctx/sessao.tsx`.
- **Supabase:** Postgres + Auth + RLS. Regras de acesso ficam no banco; tabelas sensíveis (ex.: `amizades`) só via RPC `security definer`. Testes pgTAP em `supabase/tests/database/`.
- **Login:** e-mail e senha; confirmação de e-mail desligada no painel.
- **Amigos:** adicionar por e-mail exato ou código de amigo (`usuarios.codigo_amigo`, 8 caracteres). **Sem busca por nome** (decisão do usuário, privacidade). Quem pediu não fica sabendo da recusa.
- **Dicas:** só amigos veem; `publica` existe no banco mas é recusada.
- **Cidades:** Photon (OSM) com cache na tabela `cidades`; o fetch envia `User-Agent: MinhasViagens/1.0` (o Photon dá 403 para o `okhttp` do Android).
- **Aeroportos:** base OurAirports (4.008), busca por proximidade via RPC `buscar_aeroportos`.
- **Câmbio:** PTAX do Banco Central para 10 moedas; demais com cotação manual.

## Como trabalhamos

- Uma **branch de feature por entrega**, PR para a `main`; **o usuário faz o merge**. Commit/PR só quando ele pede.
- **Migração no Supabase de produção** (`npx supabase db push --remote --yes`, na raiz) **só com OK explícito** do usuário a cada vez.
- Antes de entregar: `npx tsc --noEmit` e `npx expo lint` em `mobile/`; `npx supabase test db` na raiz (precisa do **Docker Desktop aberto**). Se `tsc` reclamar de rota nova, regenerar os tipos com `npx expo customize tsconfig.json`.
- Commits com `git commit -F` (heredoc no Bash; here-string no PowerShell falha). Mensagens e PRs em português.
- O usuário testa no celular/emulador Android com `npx expo start` em `mobile/`.
- Tudo em português do Brasil.
