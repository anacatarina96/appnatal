# AppNatal

Lembretes diários para resgatar prémios de outras apps (supermercados, bancos, lojas…) e lista de prendas com preço, link, imagem e marcação de comprado.

Funciona em iPhone, Android e Windows como app instalável (PWA), alojada no GitHub Pages.

- **Sem Supabase configurado:** a app funciona, mas os dados ficam só no aparelho onde os escreves.
- **Com Supabase:** há conta, os dados sincronizam entre o telemóvel e o computador e chega um aviso diário com os prémios por resgatar.

## Ficheiros

| Ficheiro | Para quê |
|---|---|
| `index.html`, `app.js` | A app |
| `config.js` | Endereço e chave pública do Supabase |
| `sw.js`, `manifest.webmanifest`, `icons/` | Instalação, funcionamento offline e notificações |
| `supabase/schema.sql` | Tabelas e regras de acesso |
| `supabase/functions/lembretes/index.ts` | Função que envia os avisos |
| `supabase/cron.sql` | Corre a função de hora a hora |
| `.env.local` | Chaves VAPID (só no computador, **nunca** no GitHub) |

## Ligar o Supabase (uma vez, ~15 minutos)

1. **Criar o projeto:** em [supabase.com](https://supabase.com), cria uma conta e um projeto novo. Na região, escolhe Europa.
2. **Criar as tabelas:** abre **SQL Editor**, cola o conteúdo de `supabase/schema.sql` e carrega em **Run**.
3. **Ligar a app:** em **Project Settings → API**, copia o **Project URL** e a chave **anon / publishable** para `config.js`. Faz commit e push.
4. **Contas:** em **Authentication → URL Configuration**, põe em **Site URL** o endereço da app no GitHub Pages. Se quiseres entrar sem confirmar o email, desliga **Confirm email** em **Authentication → Providers → Email**.
5. **Função dos avisos:**
   - Em **Edge Functions → Deploy a new function → Via Editor**, chama-lhe `lembretes` (neste projeto ficou `quick-service`; o nome tem de coincidir com o URL em `cron.sql`) e cola `supabase/functions/lembretes/index.ts`.
   - Nos detalhes da função, desliga **Verify JWT** (a proteção é feita pelo `CRON_SECRET`).
6. **Secrets:** em **Edge Functions → Secrets**, cria:
   - `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`: os valores que estão em `.env.local`
   - `VAPID_SUBJECT`: `mailto:` seguido do teu email
   - `CRON_SECRET`: uma palavra longa e aleatória, inventada por ti
7. **Agendar:** abre `supabase/cron.sql`, troca `O-TEU-PROJETO` e `O-TEU-SEGREDO`, cola no **SQL Editor** e carrega em **Run**.

## Ativar os avisos no telemóvel

- **iPhone (iOS 16.4 ou mais recente):** no Safari, Partilhar → "Adicionar ao ecrã principal". Abre a app pelo ícone, vai a **Conta e avisos**, entra e carrega em **Ativar avisos**.
- **Android / Windows:** abre a app, entra e carrega em **Ativar avisos**. Instalar é opcional, mas recomendado.

O aviso chega uma vez por dia, à hora escolhida, e só se houver prémios por resgatar.
