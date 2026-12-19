-- Starts the Deliver Editions and Hourly ingest workflows on time (ADR 0007, spec 005 decision 1).
-- GitHub starts this repository's scheduled runs hours late, so pg_cron in the Supabase project calls
-- GitHub's workflow_dispatch instead. pg_cron keeps UTC.
--
-- Not a Drizzle migration: PGlite has no pg_cron or pg_net. Run it in the SQL editor of the hosted
-- project, once the GitHub token is in Vault as `github_dispatch_token` (README, "Delivery").
-- Running it again replaces the function and both jobs.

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

-- Every 15 minutes from 04:00 to 07:45 UTC: a 05:30 build and 06:30 delivery in Europe/London fall in
-- it in both GMT and BST, with time to catch up. A Paper delivered at another time needs it widened.
select cron.schedule('deliver-editions', '*/15 4-7 * * *', $$select dispatch.workflow('deliver.yml')$$);

-- At 7 minutes past every hour, as spec 002 asks.
select cron.schedule('hourly-ingest', '7 * * * *', $$select dispatch.workflow('ingest.yml')$$);
