-- Wall QR check-in. The printed code is only https://www.alsancakpilates.com/yoklama.
-- The server picks the logged-in member's reservation from the current instant.
-- Slot times are timestamptz (the studio clock is Europe/Istanbul), so the
-- window is absolute: a class at T matches from T-30 minutes through T+20 minutes.
-- Early scans keep status booked, so the seat still counts toward capacity.
-- finalize_elapsed_reservations promotes those rows to attended after the
-- class starts and does not turn them into no_show. attended already means geldi.

alter table public.reservations
  add column if not exists checked_in_at timestamptz;

comment on column public.reservations.checked_in_at is
  'Wall QR scan time. Early scans leave status booked. The no-show job promotes these to attended after the class starts.';

create or replace function public.check_in_wall()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_member_id uuid;
  v_row record;
  v_already boolean;
begin
  if v_uid is null then
    raise exception 'Yetkisiz';
  end if;

  if not public.member_profile_complete(v_uid) then
    return jsonb_build_object('result', 'profile');
  end if;

  select id
  into v_member_id
  from public.members
  where user_id = v_uid;

  if v_member_id is null then
    return jsonb_build_object('result', 'profile');
  end if;

  -- now is inside [T-30 min, T+20 min] iff T is inside [now-20 min, now+30 min].
  select
    r.id,
    r.status,
    r.checked_in_at,
    s.starts_at,
    s.session_type
  into v_row
  from public.reservations r
  join public.session_slots s on s.id = r.slot_id
  where r.member_id = v_member_id
    and r.status in ('booked', 'attended', 'no_show')
    and s.starts_at >= now() - interval '20 minutes'
    and s.starts_at <= now() + interval '30 minutes'
  order by abs(extract(epoch from (s.starts_at - now()))), s.starts_at
  limit 1
  for update of r;

  if not found then
    return jsonb_build_object(
      'result', 'none',
      'message', 'Bu saat aralığında senin bir dersin yok.'
    );
  end if;

  v_already := v_row.status = 'attended' or v_row.checked_in_at is not null;

  if v_row.status = 'no_show' or (v_row.status = 'booked' and v_row.starts_at <= now()) then
    update public.reservations
    set
      status = 'attended',
      checked_in_at = coalesce(checked_in_at, now())
    where id = v_row.id
      and status in ('booked', 'no_show');
  elsif v_row.status = 'booked' and v_row.checked_in_at is null then
    update public.reservations
    set checked_in_at = now()
    where id = v_row.id
      and status = 'booked'
      and checked_in_at is null;
  elsif v_row.status = 'attended' and v_row.checked_in_at is null then
    update public.reservations
    set checked_in_at = now()
    where id = v_row.id
      and checked_in_at is null;
  end if;

  return jsonb_build_object(
    'result', 'arrived',
    'already', v_already,
    'starts_at', v_row.starts_at,
    'session_type', v_row.session_type
  );
end;
$$;

revoke all on function public.check_in_wall() from public, anon;
grant execute on function public.check_in_wall() to authenticated, service_role;

create or replace function public.finalize_elapsed_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_count integer := 0;
begin
  -- A wall scan before the class starts leaves the row booked and sets
  -- checked_in_at. Promote those to attended once the class has started.
  -- Do not write a credit row: the booking already consumed the credit.
  update public.reservations r
  set status = 'attended'
  from public.session_slots s
  where s.id = r.slot_id
    and r.status = 'booked'
    and r.checked_in_at is not null
    and s.starts_at <= now();

  for v_row in
    select r.id, r.member_package_id
    from public.reservations r
    join public.session_slots s on s.id = r.slot_id
    where r.status = 'booked'
      and r.checked_in_at is null
      and s.starts_at <= now()
    for update of r
  loop
    update public.reservations
    set status = 'no_show'
    where id = v_row.id
      and status = 'booked'
      and checked_in_at is null;

    if not found then
      continue;
    end if;

    insert into public.credit_ledger (member_package_id, reservation_id, delta, reason)
    values (v_row.member_package_id, v_row.id, 0, 'burn');

    perform public.assert_package_balance(v_row.member_package_id);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.finalize_elapsed_reservations() from public, anon, authenticated;
grant execute on function public.finalize_elapsed_reservations() to service_role;

notify pgrst, 'reload schema';
