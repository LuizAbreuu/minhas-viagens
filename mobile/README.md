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

## Estrutura

- `src/app/` — telas (Expo Router). `entrar.tsx` é pública; o resto fica em `(app)/`, que exige login.
- `src/lib/` — Supabase, busca de cidades (Photon), datas e consultas de viagens.
- `src/ctx/sessao.tsx` — sessão e perfil do usuário.
- `src/components/` — componentes de interface. O visual é **provisório**: cores em `src/constants/theme.ts`.
