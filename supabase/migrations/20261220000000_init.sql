-- EcoSense Station: skema awal (data sensor, konfigurasi, alarm, Telegram, admin).
-- Publik boleh MEMBACA data monitoring; semua penulisan lewat Edge Function
-- (service role) kecuali konfigurasi, yang boleh diubah admin login.

create table public.readings (
  id bigint generated always as identity primary key,
  device_id text not null,
  ts timestamptz not null default now(),
  distance_cm real,
  water_height_cm real,
  ph real,
  turbidity_ntu real,
  flow_lpm real,
  volume_l real,
  temp_c real,
  rh real,
  low_water_alarm boolean not null default false,
  high_water_alarm boolean not null default false,
  ph_alarm boolean not null default false,
  turb_alarm boolean not null default false
);
create index readings_device_ts_idx on public.readings (device_id, ts desc);

create table public.station_config (
  id smallint primary key default 1 check (id = 1),
  reservoir_height_cm real not null default 400 check (reservoir_height_cm > 0),
  low_water_cm real not null default 15 check (low_water_cm >= 0),
  high_water_cm real not null default 360 check (high_water_cm > 0),
  ph_min real not null default 6.5 check (ph_min between 0 and 14),
  ph_max real not null default 8.5 check (ph_max between 0 and 14),
  turbidity_max_ntu real not null default 50 check (turbidity_max_ntu >= 0),
  offline_minutes integer not null default 5 check (offline_minutes between 1 and 1440),
  updated_at timestamptz not null default now(),
  check (low_water_cm < high_water_cm),
  check (high_water_cm <= reservoir_height_cm),
  check (ph_min < ph_max)
);
insert into public.station_config (id) values (1);

create table public.device_state (
  device_id text primary key,
  last_seen timestamptz,
  online boolean not null default false,
  alarms jsonb not null default '{"lowWater":false,"highWater":false,"ph":false,"turb":false}'
);

create table public.alarm_events (
  id bigint generated always as identity primary key,
  device_id text not null,
  kind text not null check (kind in ('lowWater','highWater','ph','turb','offline')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index alarm_events_started_idx on public.alarm_events (started_at desc);

create table public.telegram_subscribers (
  chat_id bigint primary key,
  created_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- RLS: aktif di semua tabel. Tanpa policy = tidak ada akses untuk anon/authenticated.
alter table public.readings enable row level security;
alter table public.station_config enable row level security;
alter table public.device_state enable row level security;
alter table public.alarm_events enable row level security;
alter table public.telegram_subscribers enable row level security;
alter table public.admins enable row level security;

create policy "publik baca readings" on public.readings for select to anon, authenticated using (true);
create policy "publik baca config" on public.station_config for select to anon, authenticated using (true);
create policy "publik baca device_state" on public.device_state for select to anon, authenticated using (true);
create policy "publik baca alarm_events" on public.alarm_events for select to anon, authenticated using (true);
create policy "admin ubah config" on public.station_config for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- telegram_subscribers dan admins: sengaja tanpa policy (hanya service role).

-- Hak tabel: anon/authenticated hanya select (config: + update untuk admin lewat RLS).
revoke all on public.readings, public.station_config, public.device_state,
  public.alarm_events, public.telegram_subscribers, public.admins from anon, authenticated;
grant select on public.readings, public.station_config, public.device_state,
  public.alarm_events to anon, authenticated;
grant update (reservoir_height_cm, low_water_cm, high_water_cm, ph_min, ph_max,
  turbidity_max_ntu, offline_minutes, updated_at) on public.station_config to authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Realtime: dashboard menerima baris baru tanpa polling.
alter publication supabase_realtime add table public.readings, public.device_state, public.alarm_events;

-- Histori diringkas di server (maks ~500 titik) supaya rentang 30 hari tetap ringan.
create function public.get_history(p_from timestamptz, p_to timestamptz, p_device text default 'ecosense-01')
returns table (
  ts timestamptz, bucket_seconds integer, n integer,
  water_height_cm real, water_min real, water_max real,
  ph real, turbidity_ntu real, temp_c real, rh real,
  flow_lpm real, volume_l real, any_alarm boolean
)
language sql stable security invoker set search_path = ''
as $$
  with p as (
    select greatest(5, ceil(extract(epoch from (p_to - p_from)) / 500.0))::integer as b
  )
  select
    to_timestamp(floor(extract(epoch from r.ts) / p.b) * p.b) as ts,
    p.b, count(*)::integer,
    avg(r.water_height_cm)::real, min(r.water_height_cm), max(r.water_height_cm),
    avg(r.ph)::real, avg(r.turbidity_ntu)::real, avg(r.temp_c)::real, avg(r.rh)::real,
    avg(r.flow_lpm)::real, max(r.volume_l),
    bool_or(r.low_water_alarm or r.high_water_alarm or r.ph_alarm or r.turb_alarm)
  from public.readings r, p
  where r.device_id = p_device and r.ts >= p_from and r.ts <= p_to
  group by 1, p.b
  order by 1
$$;

-- Pemakaian air = jumlah kenaikan volume; penurunan (ESP32 restart) dianggap reset.
create function public.get_usage(p_from timestamptz, p_to timestamptz, p_device text default 'ecosense-01')
returns real
language sql stable security invoker set search_path = ''
as $$
  select coalesce(sum(case when prev is null then 0 when volume_l >= prev then volume_l - prev else volume_l end), 0)::real
  from (
    select volume_l, lag(volume_l) over (order by ts) as prev
    from public.readings
    where device_id = p_device and ts >= p_from and ts <= p_to and volume_l is not null
  ) t
$$;
grant execute on function public.get_history(timestamptz, timestamptz, text) to anon, authenticated;
grant execute on function public.get_usage(timestamptz, timestamptz, text) to anon, authenticated;
