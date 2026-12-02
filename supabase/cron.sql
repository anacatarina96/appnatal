-- AppNatal: corre a função "lembretes" de hora a hora.
-- Antes de correr, substitui:
--   O-TEU-PROJETO  → o identificador do projeto (está no Project URL)
--   O-TEU-SEGREDO  → o mesmo valor que puseste no secret CRON_SECRET
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'appnatal-lembretes',
  '0 * * * *',
  $$
  select net.http_post(
    url     := 'https://iwauohvhbmstcfqcfevk.supabase.co/functions/v1/quick-service',
    headers := '{"Content-Type": "application/json", "x-cron-secret": "O-TEU-SEGREDO"}'::jsonb,
    body    := '{}'::jsonb
  );
  $$
);
