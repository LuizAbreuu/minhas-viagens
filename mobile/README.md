# Minhas Viagens — app (Expo SDK 58)

## Rodar no celular

1. Instale o **Expo Go** no celular (App Store / Play Store).
2. Confira se existe `mobile/.env` (modelo em `.env.example`).
3. No terminal, dentro de `mobile/`:
   ```
   npx expo start
   ```
4. Leia o QR code com a câmera (iPhone) ou com o Expo Go (Android). Celular e computador precisam estar na mesma rede Wi-Fi. Se não conectar, use `npx expo start --tunnel`.

O app usa o projeto Supabase remoto (`jlcdtjijiedmleuvygve`).

## Verificações

```
npx tsc --noEmit   # tipos
npx expo lint      # lint
npx expo-doctor    # dependências
```

Banco (na raiz do repositório, com o Docker aberto): `npx supabase test db`.

### CI (GitHub Actions)

`.github/workflows/ci.yml` roda em todo PR e em todo push na `main`:

- **App:** `npm ci`, gera os tipos das rotas (`npx expo customize tsconfig.json`), `tsc` e `expo lint`.
- **Banco:** sobe um Postgres limpo, aplica todas as migrações e roda os testes pgTAP.

O CI só confere; não publica nada. A migração no Supabase de produção
(`npx supabase db push --remote`) e o build do app continuam manuais.

## Estrutura

- `src/app/` — telas (Expo Router). `entrar.tsx` é pública; o resto fica em `(app)/`, que exige login.
- `src/lib/` — Supabase, busca de cidades (Photon), datas e consultas de viagens.
- `src/ctx/sessao.tsx` — sessão e perfil do usuário.
- `src/components/` — componentes de interface. O visual é **provisório**: cores em `src/constants/theme.ts`.
