# Minhas Viagens

App de celular para organizar viagens, receber lembretes, controlar os gastos e trocar dicas com amigos.

Feito com Expo (React Native) e Supabase. Projeto pessoal, em desenvolvimento, com interface em português do Brasil.

## O que o app faz

- **Viagens:** destino, datas e contagem regressiva, com listas de próximas, em andamento e passadas.
- **Roteiro:** trechos (avião, ônibus, carro, trem) e hospedagens numa linha do tempo, com os horários no fuso de cada cidade.
- **Gastos:** total, por pessoa e por categoria. Valores em moeda estrangeira são convertidos pela cotação PTAX do Banco Central ou por uma cotação informada à mão.
- **Participantes:** cada pessoa entra como dono, editor ou leitor. O convite é feito a um amigo ou por código e link.
- **Amigos e dicas:** quem já foi a uma cidade deixa dicas, e elas aparecem na viagem dos amigos que vão para lá.
- **Lembretes:** notificações 30, 7 e 1 dia antes da viagem e perto do check-in do voo.

## Como funciona

```mermaid
flowchart LR
  App["App (Expo)"] -->|login e dados| SB["Supabase (Auth + Postgres)"]
  App -->|busca de cidades| Photon["Photon (OpenStreetMap)"]
  App -->|cotações| BCB["Banco Central (PTAX)"]
  SB -->|a cada 5 min| Fn["Edge Function enviar-push"]
  Fn --> Push["Serviço de push do Expo"]
  Push --> App
```

1. **O app conversa direto com o Supabase.** Não há servidor próprio no meio.
2. **As permissões ficam no banco.** O Row Level Security (RLS) define o que cada pessoa pode ver e editar; operações sensíveis, como amizades e convites, passam por funções SQL.
3. **O banco mantém os dados ligados.** Ao salvar o valor de um voo ou hotel, o gasto correspondente é criado sozinho. Ao mudar as datas, os lembretes são reagendados.
4. **Os lembretes saem de uma fila.** A cada 5 minutos o `pg_cron` verifica os avisos vencidos e chama a função que faz o envio. Detalhes em [docs/notificacoes-push.md](docs/notificacoes-push.md).

## Tecnologias

| Parte | Tecnologia |
|---|---|
| App | Expo SDK 58, React Native 0.88, Expo Router, TypeScript |
| Banco e login | Supabase (Postgres 17, Auth, RLS) |
| Notificações | Expo Push, Firebase Cloud Messaging, `pg_cron`, Edge Function |
| Dados externos | Photon, PTAX do Banco Central, OurAirports |
| Testes e CI | pgTAP, `tsc`, ESLint, GitHub Actions |

## Estrutura

```
mobile/                 app
  src/app/              telas (cada arquivo é uma rota)
  src/components/       componentes de interface
  src/lib/              regras e acesso a dados, por assunto
  src/ctx/              sessão do usuário
supabase/
  migrations/           esquema, regras de acesso e funções do banco
  functions/            Edge Function de envio de push
  tests/database/       testes pgTAP
docs/                   telas, fluxos e notificações
PRD.md                  requisitos e decisões do produto
```

## Como rodar

Você precisa do Node.js 24, de uma conta no [Supabase](https://supabase.com) e, para rodar os testes do banco, do Docker.

### 1. Banco

Crie um projeto no Supabase. Na raiz do repositório, conecte-o e aplique as migrações:

```sh
npx supabase login
npx supabase link --project-ref SEU_REF
npx supabase db push
```

No painel, em Authentication, desligue a confirmação de e-mail: o app entra direto após o cadastro.

### 2. Variáveis de ambiente

```sh
cd mobile
npm ci
```

Copie `mobile/.env.example` para `mobile/.env` e preencha com os dados do seu projeto:

| Variável | O que é |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | chave publicável (`sb_publishable_...`) |

> Tudo que começa com `EXPO_PUBLIC_` vai dentro do app e pode ser lido por quem o instala. Nunca coloque ali a chave secreta (`sb_secret_...`).

### 3. App

Ainda em `mobile/`, para abrir no Expo Go:

```sh
npx expo start --go
```

No Android, o Expo Go não recebe notificações push. Para isso é preciso um build próprio, explicado em [docs/notificacoes-push.md](docs/notificacoes-push.md).

## Gerar o APK para Android

O build é feito na nuvem do Expo (EAS). Para usar a sua conta, troque `owner` e `projectId` no `mobile/app.json`. Em `mobile/`, com o `google-services.json` do seu projeto Firebase salvo nessa pasta, configure uma única vez:

```sh
npx eas-cli@latest login
npx eas-cli@latest env:push preview --path .env
npx eas-cli@latest env:set --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment preview --environment development
```

Depois, a cada nova versão:

```sh
npx eas-cli@latest build --platform android --profile preview
```

No fim aparece um link com QR code para instalar o APK no celular.

## Testes

```sh
# em mobile/
npx tsc --noEmit
npx expo lint

# na raiz, com o Docker aberto
npx supabase db start
npx supabase test db
```

O GitHub Actions roda essas verificações em todo PR e em todo push na `main`. Ele não publica nada: migrações e builds são manuais.

## Chaves e arquivos fora do git

| Arquivo | Conteúdo |
|---|---|
| `mobile/.env` | URL e chave publicável do Supabase |
| `mobile/google-services.json` | configuração do Firebase para Android |
| `*firebase-adminsdk*.json` | chave privada do Firebase; guarde fora do projeto |

## Próximas etapas

- Recuperação de senha
- Histórico de preços por destino, corrigido pela inflação
- Card de resumo para compartilhar a viagem
- Checklist, anexos offline e divisão de gastos

A lista completa está no [PRD.md](PRD.md).
