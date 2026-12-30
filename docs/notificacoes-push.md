# Notificações push: como funciona e como ativar

## Como funciona

1. O banco agenda os lembretes em `notificacoes_agendadas` (30, 7 e 1 dia antes; check-in 24 h antes do voo).
2. A cada 5 minutos o `pg_cron` roda `disparar_push()`. Se houver aviso vencido, ela chama a Edge Function `enviar-push`.
3. A função reserva os avisos, envia pelo serviço de push do Expo e devolve à fila o que falhar por erro temporário.
4. Depois de 15 minutos ela confere os recibos e apaga os aparelhos que desinstalaram o app.

Um aviso com mais de 6 horas de atraso é descartado. Quem desligou o tipo em Perfil → Notificações não recebe.

| Parte | Onde |
|---|---|
| Fila, textos, cron | `supabase/migrations/20261215120000_notificacoes_push.sql` |
| Envio | `supabase/functions/enviar-push/index.ts` |
| Permissão, token, toque no aviso | `mobile/src/lib/notificacoes.ts` |

O push remoto **não funciona no Expo Go do Android**. Lá o app roda normalmente, só sem avisos.

## Ativar (uma vez só)

### 1. Projeto no Expo

Na pasta `mobile/`, entre na sua conta (ou crie uma em expo.dev) e ligue o projeto. O segundo comando grava o `projectId` no `app.json`; esse valor vai para o git.

```powershell
npx eas-cli@latest login
```

```powershell
npx eas-cli@latest init
```

### 2. Projeto no Firebase

1. Em console.firebase.google.com, crie um projeto (o Analytics é dispensável).
2. Adicione um app **Android** com o pacote `br.com.minhasviagens.app`.
3. Baixe o `google-services.json` e salve em `mobile/google-services.json`. Ele fica fora do git; para o build na nuvem, envie-o ao EAS uma vez (em `mobile/`):

   ```powershell
   npx eas-cli@latest env:set --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment preview --environment development
   ```

4. Em Configurações do projeto → Contas de serviço, clique em **Gerar nova chave privada**. Esse arquivo é **secreto**: guarde fora da pasta do projeto.

### 3. Chave do Firebase no Expo

O assistente de credenciais do site do Expo exige um keystore; use o terminal, em `mobile/`:

```powershell
npx eas-cli@latest credentials -p android
```

Escolha o perfil `development` → **Google Service Account** → **Manage your Google Service Account Key for Push Notifications (FCM V1)** → **Set up…** → **Upload a new service account key**, e informe o caminho completo do `.json` da chave.

### 4. Supabase de produção

A migração e a função já foram para a produção em 15/12/2026. Para publicar mudanças futuras, na raiz do projeto:

```powershell
npx supabase db push --remote --yes
```

```powershell
npx supabase functions deploy enviar-push
```

**Falta fazer**, no SQL Editor do painel. É isto que liga o envio:

```sql
select vault.create_secret('https://jlcdtjijiedmleuvygve.supabase.co', 'push_project_url');
```

Para desligar tudo: `delete from vault.secrets where name = 'push_project_url';`

### 5. Build no celular (nuvem do Expo)

O build local no Windows não funciona nesta máquina: o caminho com espaço ("Luiz Abreu") e o limite de 260 caracteres quebram a compilação C++ do `react-native-reanimated`. Por isso o build é feito no EAS, que no plano gratuito dá 15 builds Android por mês, sem cobrança extra. Em `mobile/`:

```powershell
npx eas-cli@latest build --platform android --profile development
```

Na primeira vez, aceite gerar o keystore (o Expo guarda). No fim, abra o link ou QR code no celular e instale o APK.

Depois disso, no dia a dia basta `npx expo start` e abrir o app instalado. Para usar o Expo Go, `npx expo start --go`. Só é preciso refazer o build ao mudar o `app.json` ou instalar pacote com código nativo. O `.env` não vai para a nuvem: no build de desenvolvimento o JavaScript vem do computador, mas um build de produção vai precisar das variáveis no EAS.

## Testar

Ative os lembretes em Perfil → Notificações e adiante um aviso seu no SQL Editor (troque o e-mail):

```sql
update public.notificacoes_agendadas set enviar_em = now()
where id = (
  select n.id from public.notificacoes_agendadas n
  join public.usuarios u on u.id = n.usuario_id
  where u.email = 'SEU_EMAIL' and not n.enviada
  order by n.enviar_em limit 1
);
```

O aviso chega em até 5 minutos. Se não chegar, veja os logs da função `enviar-push` no painel do Supabase.
