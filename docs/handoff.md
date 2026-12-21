# Handoff — Minhas Viagens (15/12/2026)

Documento para retomar o trabalho numa sessão nova. Leia junto com o
[PRD.md](../PRD.md) e o [docs/telas-e-fluxos.md](telas-e-fluxos.md).

## Onde estamos

- **main** em `ea9490f` (merge do PR #9). Repositório: github.com/LuizAbreuu/minhas-viagens
- **Fase 1 (MVP):** login, viagens, roteiro (trechos e hospedagens), gastos com câmbio (PTAX) e base de aeroportos prontos e testados no celular. Aba Sobre (PR #7), convite por link ou código (PR #8) e tela Início (PR #9) também. **Falta** ativar as notificações push: o código está na branch `feat/notificacoes-push`.
- **Fase 2 (Social): completa.** Amizades (PR #3), dicas (PR #4), dicas dos amigos na viagem + "Fui e recomendo" + convite pós-viagem (PR #5).
- **CI (PR #6):** `.github/workflows/ci.yml` roda em todo PR e push na main: app (`npx expo customize tsconfig.json`, `tsc`, `expo lint`) e banco (Supabase CLI 3.5.0, `supabase db start`, `supabase test db`). Primeira execução passou. Sem CD, de propósito.
- **Supabase remoto** (projeto `jlcdtjijiedmleuvygve`): as 8 migrações estão aplicadas e a função `enviar-push` está publicada. O envio só liga quando `push_project_url` for cadastrada no Vault.

## Próximo passo: ativar as notificações push

O passo a passo (contas do Expo e do Firebase, produção e build no celular) está em [notificacoes-push.md](notificacoes-push.md). Decisões: push remoto pelo serviço do Expo e development build na nuvem (EAS), porque o build local falha no Windows por causa do caminho com espaço e do limite de 260 caracteres.

Com o development build pronto, testar também o link `minhasviagens://convite/CÓDIGO`, que não abre no Expo Go.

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
