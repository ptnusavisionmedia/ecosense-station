-- Hapus data mentah lebih dari 30 hari setiap hari pukul 03:00 WIB (20:00 UTC).
-- Butuh ekstensi pg_cron (Dashboard > Database > Extensions).
create extension if not exists pg_cron;
select cron.schedule('ecosense-retention', '0 20 * * *',
  $$ delete from public.readings where ts < now() - interval '30 days' $$);
