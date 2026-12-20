-- Starts the Hourly run workflow on time (ADR 0007, ADR 0008, spec 010 item 3).
-- GitHub starts this repository's scheduled runs hours late, so pg_cron in the Supabase project calls
-- GitHub's workflow_dispatch instead. pg_cron keeps UTC.
--
-- Not a Drizzle migration: PGlite has no pg_cron or pg_net. Run it in the SQL editor of the hosted
-- project, once the GitHub token is in Vault as `github_dispatch_token` (README, "Delivery").
-- Running it again replaces the function and the job, and removes the two jobs from before spec 010.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists dispatch;
revoke all on schema dispatch from public, anon, authenticated;

-- Asks GitHub to run one workflow on main. pg_net sends it after the transaction commits; GitHub's
-- answer lands in net._http_response (204 when accepted).
create or replace function dispatch.workflow(workflow text) returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text;
begin
  select decrypted_secret into token from vault.decrypted_secrets where name = 'github_dispatch_token';
  if token is null then
    raise exception 'Vault has no github_dispatch_token secret. The README section "Delivery" has the steps.';
  end if;
  return net.http_post(
    url := format('https://api.github.com/repos/denwz/masthead/actions/workflows/%s/dispatches', workflow),
    body := jsonb_build_object('ref', 'main'),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || token,
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      'User-Agent', 'masthead-dispatch',
      'X-GitHub-Api-Version', '2022-11-28'
    )
  );
end;
$$;
revoke all on function dispatch.workflow(text) from public, anon, authenticated;

-- Before spec 010, delivery ran every 15 minutes from 04:00 to 07:45 UTC and ingest once an hour, as two
-- jobs. One hourly run does both now.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'deliver-editions') then
    perform cron.unschedule('deliver-editions');
  end if;
  if exists (select 1 from cron.job where jobname = 'hourly-ingest') then
    perform cron.unschedule('hourly-ingest');
  end if;
end;
$$;

-- At 7 minutes past every hour, as spec 002 asks of the ingest pass; the hour's Editions follow it and are
-- on time until half past (spec 010, item 9).
select cron.schedule('hourly-run', '7 * * * *', $$select dispatch.workflow('hourly.yml')$$);
