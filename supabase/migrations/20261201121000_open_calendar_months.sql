-- Keep the public calendar bookable for the current month and the next one.
-- The slot grid stays the one slot_is_legal already enforces: 50 minutes,
-- private 2 / group 14, Monday–Friday 07:00–21:00, Saturday 09:00–21:00,
-- Sunday closed. A date in studio_closed_dates, or a slot already marked
-- closed, is an explicit closure and is not opened again. An empty shift
-- save is an explicit clear for that teacher and day.

create table if not exists public.studio_closed_dates (
  closed_on date primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.teacher_shift_omissions (
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  shift_date date not null,
  created_at timestamptz not null default now(),
  primary key (teacher_id, shift_date)
);

alter table public.studio_closed_dates enable row level security;
alter table public.teacher_shift_omissions enable row level security;

revoke all on table public.studio_closed_dates from public, anon, authenticated;
revoke all on table public.teacher_shift_omissions from public, anon, authenticated;

create or replace function public.remember_explicit_slot_closure()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date date;
begin
  v_date := (timezone('Europe/Istanbul', new.starts_at))::date;

  if new.status = 'closed' and (tg_op = 'INSERT' or old.status is distinct from 'closed') then
    if not exists (
      select 1
      from public.session_slots s
      where (timezone('Europe/Istanbul', s.starts_at))::date = v_date
        and s.id <> new.id
        and s.status in ('draft', 'open', 'full')
    ) then
      insert into public.studio_closed_dates (closed_on)
      values (v_date)
      on conflict (closed_on) do nothing;
    end if;
  elsif tg_op = 'UPDATE' and old.status = 'closed' and new.status is distinct from 'closed' then
    if not exists (
      select 1
      from public.session_slots s
      where (timezone('Europe/Istanbul', s.starts_at))::date = v_date
        and s.id <> new.id
        and s.status = 'closed'
    ) then
      delete from public.studio_closed_dates
      where closed_on = v_date;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists session_slots_remember_closure on public.session_slots;

create trigger session_slots_remember_closure
  after insert or update of status on public.session_slots
  for each row
  execute function public.remember_explicit_slot_closure();

create or replace function public.admin_save_teacher_shifts(
  p_username text,
  p_password text,
  p_teacher_id uuid,
  p_date date,
  p_shifts jsonb,
  p_force boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_elem jsonb;
  v_start time;
  v_end time;
  v_prev_end time := null;
  v_blocked jsonb;
begin
  if not public.admin_login(p_username, p_password) then
    raise exception 'Yetkisiz';
  end if;

  if p_teacher_id is null or p_date is null or jsonb_typeof(coalesce(p_shifts, '[]'::jsonb)) <> 'array' then
    raise exception 'Geçersiz tarih aralığı';
  end if;

  if not exists (select 1 from public.teachers where id = p_teacher_id) then
    raise exception 'Antrenör bulunamadı';
  end if;

  for v_elem in
    select value
    from jsonb_array_elements(coalesce(p_shifts, '[]'::jsonb))
    order by value->>'start'
  loop
    v_start := (v_elem->>'start')::time;
    v_end := (v_elem->>'end')::time;
    if v_start is null or v_end is null or v_end <= v_start then
      raise exception 'Geçersiz tarih aralığı';
    end if;
    if v_prev_end is not null and v_start < v_prev_end then
      raise exception 'Geçersiz tarih aralığı';
    end if;
    v_prev_end := v_end;
  end loop;

  select coalesce(jsonb_agg(item order by item->>'starts_at'), '[]'::jsonb)
  into v_blocked
  from (
    select jsonb_build_object(
      'id', r.id,
      'full_name', m.full_name,
      'starts_at', s.starts_at,
      'session_type', s.session_type,
      'status', r.status
    ) as item
    from public.reservations r
    join public.session_slots s on s.id = r.slot_id
    join public.members m on m.id = r.member_id
    where coalesce(r.teacher_id, r.instructor_id) = p_teacher_id
      and r.status in ('booked', 'attended', 'no_show')
      and (timezone('Europe/Istanbul', s.starts_at))::date = p_date
      and not public.shift_list_covers(
        coalesce(p_shifts, '[]'::jsonb),
        (timezone('Europe/Istanbul', s.starts_at))::time,
        (timezone('Europe/Istanbul', s.ends_at))::time
      )
  ) listed;

  if jsonb_array_length(v_blocked) > 0 and p_force is distinct from true then
    return jsonb_build_object('saved', false, 'reservations', v_blocked);
  end if;

  delete from public.teacher_shifts
  where teacher_id = p_teacher_id
    and date = p_date;

  insert into public.teacher_shifts (teacher_id, date, start_time, end_time)
  select
    p_teacher_id,
    p_date,
    (elem->>'start')::time,
    (elem->>'end')::time
  from jsonb_array_elements(coalesce(p_shifts, '[]'::jsonb)) elem;

  if jsonb_array_length(coalesce(p_shifts, '[]'::jsonb)) = 0 then
    insert into public.teacher_shift_omissions (teacher_id, shift_date)
    values (p_teacher_id, p_date)
    on conflict (teacher_id, shift_date) do nothing;
  else
    delete from public.teacher_shift_omissions
    where teacher_id = p_teacher_id
      and shift_date = p_date;
  end if;

  return jsonb_build_object('saved', true, 'reservations', v_blocked);
end;
$$;

create or replace function public.admin_fill_month_from_hours(
  p_username text,
  p_password text,
  p_month date,
  p_hours jsonb,
  p_holidays jsonb default '[]'::jsonb,
  p_force boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month date;
  v_from date;
  v_to date;
  v_row jsonb;
  v_teacher uuid;
  v_start time;
  v_end time;
  v_day date;
  v_shifts jsonb;
  v_saved jsonb;
  v_skipped jsonb := '[]'::jsonb;
  v_written integer := 0;
begin
  if not public.admin_login(p_username, p_password) then
    raise exception 'Yetkisiz';
  end if;

  if p_month is null or jsonb_typeof(coalesce(p_hours, '[]'::jsonb)) <> 'array' then
    raise exception 'Geçersiz tarih aralığı';
  end if;

  v_month := date_trunc('month', p_month)::date;
  v_from := v_month;
  v_to := (v_month + interval '1 month' - interval '1 day')::date;

  insert into public.studio_closed_dates (closed_on)
  select holiday.value::date
  from jsonb_array_elements_text(coalesce(p_holidays, '[]'::jsonb)) as holiday(value)
  where holiday.value ~ '^\d{4}-\d{2}-\d{2}$'
  on conflict (closed_on) do nothing;

  for v_row in
    select value from jsonb_array_elements(coalesce(p_hours, '[]'::jsonb))
  loop
    v_teacher := nullif(v_row->>'teacher_id', '')::uuid;
    v_start := nullif(v_row->>'start', '')::time;
    v_end := nullif(v_row->>'end', '')::time;

    if v_teacher is null or v_start is null or v_end is null or v_end <= v_start then
      raise exception 'Geçersiz tarih aralığı';
    end if;

    if not exists (select 1 from public.teachers where id = v_teacher) then
      raise exception 'Antrenör bulunamadı';
    end if;

    v_day := v_from;
    while v_day <= v_to loop
      if extract(dow from v_day) = 0 or exists (
        select 1
        from jsonb_array_elements_text(coalesce(p_holidays, '[]'::jsonb)) as holiday(value)
        where holiday.value ~ '^\d{4}-\d{2}-\d{2}$'
          and holiday.value::date = v_day
      ) then
        v_shifts := '[]'::jsonb;
      else
        v_shifts := jsonb_build_array(jsonb_build_object(
          'start', to_char(v_start, 'HH24:MI'),
          'end', to_char(v_end, 'HH24:MI')
        ));
      end if;

      v_saved := public.admin_save_teacher_shifts(
        p_username,
        p_password,
        v_teacher,
        v_day,
        v_shifts,
        p_force
      );

      if coalesce((v_saved->>'saved')::boolean, false) then
        v_written := v_written + 1;
      else
        v_skipped := v_skipped || jsonb_build_array(jsonb_build_object(
          'teacher_id', v_teacher,
          'date', v_day,
          'reservations', v_saved->'reservations'
        ));
      end if;

      v_day := v_day + 1;
    end loop;
  end loop;

  return jsonb_build_object('written', v_written, 'skipped', v_skipped);
end;
$$;

create or replace function public.carry_teacher_shift_template(p_from date, p_to date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date;
  v_teacher_id uuid;
  v_source date;
  v_written integer := 0;
  v_inserted integer;
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'Geçersiz tarih aralığı';
  end if;

  v_day := p_from;
  while v_day <= p_to loop
    if extract(dow from v_day) <> 0 then
      for v_teacher_id in
        select id from public.teachers order by full_name
      loop
        if exists (
          select 1
          from public.teacher_shift_omissions o
          where o.teacher_id = v_teacher_id
            and o.shift_date = v_day
        ) then
          continue;
        end if;

        if exists (
          select 1
          from public.teacher_shifts sh
          where sh.teacher_id = v_teacher_id
            and sh.date = v_day
        ) then
          continue;
        end if;

        select max(sh.date)
        into v_source
        from public.teacher_shifts sh
        where sh.teacher_id = v_teacher_id
          and sh.date < v_day
          and extract(isodow from sh.date) = extract(isodow from v_day);

        if v_source is null then
          continue;
        end if;

        insert into public.teacher_shifts (teacher_id, date, start_time, end_time)
        select v_teacher_id, v_day, sh.start_time, sh.end_time
        from public.teacher_shifts sh
        where sh.teacher_id = v_teacher_id
          and sh.date = v_source;

        get diagnostics v_inserted = row_count;
        if v_inserted > 0 then
          v_written := v_written + 1;
        end if;
      end loop;
    end if;

    v_day := v_day + 1;
  end loop;

  return v_written;
end;
$$;

create or replace function public.open_calendar_slot(
  p_starts_at timestamptz,
  p_session_type public.session_type
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.session_slots s
    where s.starts_at = p_starts_at
      and s.status = 'closed'
      and s.session_type = p_session_type
  ) then
    return 0;
  end if;

  if exists (
    select 1
    from public.session_slots s
    where s.starts_at = p_starts_at
      and s.session_type = p_session_type
      and s.status in ('open', 'full')
  ) then
    return 0;
  end if;

  perform public.ensure_open_slot(p_starts_at, p_session_type);
  return 1;
exception
  when others then
    if sqlerrm = 'Mevcut rezervasyonlar yeni kapasiteyi aşıyor' then
      return 0;
    end if;
    raise;
end;
$$;

create or replace function public.ensure_public_calendar()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (timezone('Europe/Istanbul', now()))::date;
  v_from date := v_today;
  v_to date := (date_trunc('month', v_today)::date + interval '2 months' - interval '1 day')::date;
  v_shifts integer := 0;
  v_generated integer := 0;
  v_closed integer := 0;
  v_opened integer := 0;
  v_start timestamptz;
begin
  v_shifts := public.carry_teacher_shift_template(v_from, v_to);

  update public.session_slots s
  set status = 'closed'
  where s.starts_at > now()
    and s.status in ('open', 'full')
    and (timezone('Europe/Istanbul', s.starts_at))::date in (
      select c.closed_on from public.studio_closed_dates c
    );

  get diagnostics v_closed = row_count;

  v_generated := public.generate_session_slots(v_from, v_to);

  for v_start in
    select distinct s.starts_at
    from public.session_slots s
    where s.starts_at > now()
      and (timezone('Europe/Istanbul', s.starts_at))::date between v_from and v_to
      and public.slot_is_legal(s.starts_at)
      and s.status in ('draft', 'open', 'full')
      and not exists (
        select 1
        from public.studio_closed_dates c
        where c.closed_on = (timezone('Europe/Istanbul', s.starts_at))::date
      )
    order by s.starts_at
  loop
    v_opened := v_opened + public.open_calendar_slot(v_start, 'private');
    v_opened := v_opened + public.open_calendar_slot(v_start, 'group');
  end loop;

  delete from public.session_slots s
  where s.status = 'draft'
    and s.session_type is null
    and s.starts_at > now()
    and (timezone('Europe/Istanbul', s.starts_at))::date between v_from and v_to
    and not exists (
      select 1 from public.reservations r where r.slot_id = s.id
    )
    and exists (
      select 1
      from public.session_slots typed
      where typed.starts_at = s.starts_at
        and typed.session_type = 'private'
        and typed.status in ('open', 'full', 'closed')
    )
    and exists (
      select 1
      from public.session_slots typed
      where typed.starts_at = s.starts_at
        and typed.session_type = 'group'
        and typed.status in ('open', 'full', 'closed')
    );

  return jsonb_build_object(
    'from_date', v_from,
    'to_date', v_to,
    'shift_days', v_shifts,
    'slots_generated', v_generated,
    'slots_closed', v_closed,
    'slots_opened', v_opened
  );
end;
$$;

revoke all on function public.remember_explicit_slot_closure() from public, anon, authenticated;
revoke all on function public.carry_teacher_shift_template(date, date) from public, anon, authenticated;
revoke all on function public.open_calendar_slot(timestamptz, public.session_type) from public, anon, authenticated;
revoke all on function public.ensure_public_calendar() from public, anon, authenticated;

grant execute on function public.carry_teacher_shift_template(date, date) to service_role;
grant execute on function public.open_calendar_slot(timestamptz, public.session_type) to service_role;
grant execute on function public.ensure_public_calendar() to service_role;

do $$
declare
  v_jobid bigint;
begin
  select jobid
  into v_jobid
  from cron.job
  where jobname = 'open-calendar-months';

  if v_jobid is not null then
    perform cron.unschedule(v_jobid);
  end if;
end;
$$;

select cron.schedule(
  'open-calendar-months',
  '5 21 * * *',
  $$select public.ensure_public_calendar();$$
);

select public.ensure_public_calendar();

notify pgrst, 'reload schema';
