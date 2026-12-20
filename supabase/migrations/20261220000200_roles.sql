-- Tiga tingkat akses: tamu (anon) hanya statistik harian lewat fungsi agregat,
-- member (authenticated = email sudah dikonfirmasi) membaca data monitoring,
-- admin (tabel admins) mengubah konfigurasi.

-- 1. Tutup baca anonim pada data monitoring.
drop policy "publik baca readings" on public.readings;
drop policy "publik baca config" on public.station_config;
drop policy "publik baca device_state" on public.device_state;
drop policy "publik baca alarm_events" on public.alarm_events;

revoke select on public.readings, public.station_config, public.device_state, public.alarm_events from anon;

create policy "member baca readings" on public.readings for select to authenticated using (true);
create policy "member baca config" on public.station_config for select to authenticated using (true);
create policy "member baca device_state" on public.device_state for select to authenticated using (true);
create policy "member baca alarm_events" on public.alarm_events for select to authenticated using (true);

revoke execute on function public.get_history(timestamptz, timestamptz, text) from public, anon;
revoke execute on function public.get_usage(timestamptz, timestamptz, text) from public, anon;
grant execute on function public.get_history(timestamptz, timestamptz, text) to authenticated;
grant execute on function public.get_usage(timestamptz, timestamptz, text) to authenticated;

-- 2. Statistik harian untuk tamu: hanya agregat per hari (WIB), tidak ada baris mentah.
create function public.get_public_stats(p_days integer default 30, p_device text default 'ecosense-01')
returns table (
  day date, n integer,
  water_avg real, water_min real, water_max real,
  ph_avg real, ph_min real, ph_max real,
  turb_avg real, turb_max real,
  temp_avg real, rh_avg real,
  usage_l real, alarm_count integer, reservoir_cm real
)
language sql stable security definer set search_path = ''
as $$
  with lim as (select least(greatest(coalesce(p_days, 30), 1), 90) as d),
  r as (
    select (x.ts at time zone 'Asia/Jakarta')::date as day, x.*,
           lag(x.volume_l) over (order by x.ts) as prev_vol
    from public.readings x, lim
    where x.device_id = p_device and x.ts >= now() - make_interval(days => lim.d)
  ),
  a as (
    select (e.started_at at time zone 'Asia/Jakarta')::date as day, count(*)::integer as c
    from public.alarm_events e, lim
    where e.device_id = p_device and e.started_at >= now() - make_interval(days => lim.d)
    group by 1
  )
  select r.day, count(*)::integer,
         avg(r.water_height_cm)::real, min(r.water_height_cm), max(r.water_height_cm),
         avg(r.ph)::real, min(r.ph), max(r.ph),
         avg(r.turbidity_ntu)::real, max(r.turbidity_ntu),
         avg(r.temp_c)::real, avg(r.rh)::real,
         coalesce(sum(case when r.prev_vol is null or r.volume_l is null then 0
                           when r.volume_l >= r.prev_vol then r.volume_l - r.prev_vol
                           else r.volume_l end), 0)::real,
         coalesce(max(a.c), 0),
         (select c.reservoir_height_cm from public.station_config c where c.id = 1)
  from r left join a on a.day = r.day
  group by r.day
  order by r.day
$$;
revoke execute on function public.get_public_stats(integer, text) from public;
grant execute on function public.get_public_stats(integer, text) to anon, authenticated;

-- 3. Tautan Telegram per akun (menggantikan langganan terbuka lewat /start).
delete from public.telegram_subscribers;
alter table public.telegram_subscribers
  add column user_id uuid not null unique references auth.users (id) on delete cascade;

create table public.telegram_link_codes (
  code text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null
);
alter table public.telegram_link_codes enable row level security;
revoke all on public.telegram_link_codes from anon, authenticated;

create function public.create_telegram_link_code() returns text
language plpgsql security definer set search_path = ''
as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'Belum login.' using errcode = '28000'; end if;
  delete from public.telegram_link_codes where user_id = auth.uid() or expires_at < now();
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.telegram_link_codes (code, user_id, expires_at) values (c, auth.uid(), now() + interval '10 minutes');
  return c;
end $$;

create function public.telegram_link_status() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.telegram_subscribers where user_id = auth.uid()) $$;

create function public.unlink_telegram() returns void
language sql security definer set search_path = ''
as $$ delete from public.telegram_subscribers where user_id = auth.uid() $$;

-- Dipanggil Edge Function (service role) saat pengguna kirim /start KODE.
-- Atomik: kode sekali pakai, dan satu akun hanya satu chat (juga sebaliknya).
create function public.consume_telegram_link_code(p_code text, p_chat bigint) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare uid uuid;
begin
  delete from public.telegram_link_codes where code = upper(trim(p_code)) and expires_at >= now() returning user_id into uid;
  if uid is null then return false; end if;
  delete from public.telegram_subscribers where user_id = uid or chat_id = p_chat;
  insert into public.telegram_subscribers (chat_id, user_id) values (p_chat, uid);
  return true;
end $$;

revoke execute on function public.create_telegram_link_code(), public.telegram_link_status(), public.unlink_telegram(),
  public.consume_telegram_link_code(text, bigint) from public, anon, authenticated;
grant execute on function public.create_telegram_link_code(), public.telegram_link_status(), public.unlink_telegram() to authenticated;
grant execute on function public.consume_telegram_link_code(text, bigint) to service_role;
