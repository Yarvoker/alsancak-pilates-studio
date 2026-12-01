-- After the Istanbul expiry day has fully passed, remaining lesson credits
-- drop to zero. The package row, payments, and existing reservations stay.
-- Validity is the stored expiry (expires_at, otherwise expires_on) through
-- 23:59 Europe/Istanbul on that calendar day. When both are null, the window
-- is package_expires_at(starts_on): the end of the 45th day after starts_on.
-- pg_cron runs in GMT. 21:05 UTC is 00:05 Europe/Istanbul, so a package that
-- expires today stays usable until that day ends.

alter table public.credit_ledger drop constraint credit_ledger_check;

alter table public.credit_ledger add constraint credit_ledger_check check (
  ((reason = 'assign'::text) and (delta > 0))
  or ((reason = 'book'::text) and (delta < 0))
  or ((reason = 'refund'::text) and (delta > 0))
  or ((reason = 'burn'::text) and (delta = 0))
  or ((reason = 'adjust'::text) and (delta <> 0))
  or ((reason = 'expire'::text) and (delta < 0))
);

create or replace function public.zero_expired_package_credits()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (timezone('Europe/Istanbul', now()))::date;
  v_row record;
  v_count integer := 0;
begin
  for v_row in
    select
      mp.id,
      mp.credits_remaining
    from public.member_packages mp
    where mp.credits_remaining > 0
      and coalesce(
        (timezone('Europe/Istanbul', mp.expires_at))::date,
        mp.expires_on,
        (timezone('Europe/Istanbul', public.package_expires_at(mp.starts_on)))::date
      ) < v_today
    order by mp.id
    for update of mp
  loop
    update public.member_packages
    set credits_remaining = 0
    where id = v_row.id
      and credits_remaining = v_row.credits_remaining
      and credits_remaining > 0;

    if not found then
      continue;
    end if;

    insert into public.credit_ledger (member_package_id, delta, reason)
    values (v_row.id, -v_row.credits_remaining, 'expire');

    perform public.assert_package_balance(v_row.id);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.zero_expired_package_credits() from public, anon, authenticated;
grant execute on function public.zero_expired_package_credits() to service_role;

do $$
declare
  v_jobid bigint;
begin
  select jobid
  into v_jobid
  from cron.job
  where jobname = 'zero-expired-package-credits';

  if v_jobid is not null then
    perform cron.unschedule(v_jobid);
  end if;
end;
$$;

select cron.schedule(
  'zero-expired-package-credits',
  '5 21 * * *',
  $$select public.zero_expired_package_credits();$$
);

select public.zero_expired_package_credits();

notify pgrst, 'reload schema';
