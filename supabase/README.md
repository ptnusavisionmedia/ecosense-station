# Supabase: backend EcoSense Station

Database Postgres, Realtime, Auth admin, dan dua Edge Function (`ingest`, `telegram`) plus `watchdog`.
Semua berjalan di paket gratis, tanpa server yang harus menyala.

## Setup (sekali saja)

Jalankan dari folder repo. Perintah memakai `npx supabase` jadi tidak perlu instal apa pun.

1. Buat proyek di [supabase.com](https://supabase.com/dashboard) (region Singapore). Catat **Project ref** (bagian depan URL proyek).
2. Hubungkan dan buat tabel:
   ```powershell
   npx supabase login
   npx supabase link --project-ref PROJECT_REF
   npx supabase db push
   ```
   Migrasi kedua memakai `pg_cron`. Kalau gagal, aktifkan dulu di Dashboard > Database > Extensions.
3. Isi rahasia. Ganti nilainya dengan teks acak panjang Anda sendiri (bukan contoh ini):
   ```powershell
   npx supabase secrets set DEVICE_API_KEY=... TELEGRAM_WEBHOOK_SECRET=... WATCHDOG_SECRET=...
   npx supabase secrets set TELEGRAM_BOT_TOKEN=...
   ```
   Opsional: `TELEGRAM_ALLOWED_CHAT_IDS=111,222` agar hanya chat itu yang boleh memakai bot.
4. Deploy function (pengaturan `verify_jwt = false` dibaca dari `config.toml`):
   ```powershell
   npx supabase functions deploy
   ```
5. Arahkan bot Telegram ke function (isi token dan secret yang sama dengan langkah 3):
   ```powershell
   curl "https://api.telegram.org/botTOKEN/setWebhook" --data-urlencode "url=https://PROJECT_REF.supabase.co/functions/v1/telegram" --data-urlencode "secret_token=TELEGRAM_WEBHOOK_SECRET"
   ```
6. Pendaftaran umum **dibiarkan nyala** (member mendaftar sendiri). Pastikan **Confirm email** nyala di Authentication > Sign In / Providers > Email. Isi **Site URL** dan **Redirect URLs** (Authentication > URL Configuration) dengan alamat Vercel Anda, misalnya `https://nama-anda.vercel.app` dan `https://nama-anda.vercel.app/masuk`, supaya tautan konfirmasi mengarah ke situs Anda. Untuk dipakai sungguhan, atur SMTP sendiri (Authentication > SMTP) karena email bawaan Supabase dibatasi.
7. Buat admin (akun biasa yang didaftarkan lewat dashboard Supabase, bukan lewat halaman daftar): Authentication > Users > **Add user** (email dan password), lalu di SQL Editor:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'EMAIL_ADMIN';
   ```
8. Jadwalkan pengecekan offline tiap menit (SQL Editor; ganti dua nilai):
   ```sql
   select vault.create_secret('https://PROJECT_REF.supabase.co/functions/v1/watchdog', 'watchdog_url');
   select vault.create_secret('ISI_DENGAN_WATCHDOG_SECRET', 'watchdog_secret');
   select cron.schedule('ecosense-watchdog', '* * * * *', $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'watchdog_url'),
       headers := jsonb_build_object('x-watchdog-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'watchdog_secret'))
     ) $$);
   ```
9. Salin `web/.env.example` menjadi `web/.env.local`, isi `VITE_SUPABASE_URL` (Project URL) dan `VITE_SUPABASE_ANON_KEY` (anon key) dari Project Settings > API. Jangan memakai `service_role`. Isi juga `VITE_TELEGRAM_BOT` dengan nama pengguna bot (tanpa @). Nilai yang sama diisi di Vercel > Settings > Environment Variables.
10. Isi `SUPABASE_INGEST_URL` dan `DEVICE_API_KEY` di sketch Wokwi.

## Batas paket gratis

- Function: 500 ribu panggilan per bulan. Kiriman tiap 10 detik (260 ribu) ditambah watchdog (43 ribu) masih muat. Interval 5 detik tidak muat.
- Database 500 MB. Data mentah dihapus setelah 30 hari.
- Proyek yang tidak aktif 1 minggu dijeda; aktifkan lagi dari Dashboard.

## Uji

```powershell
npm test
```

Tes logika alarm, validasi, pemakaian air, dan kode tautan Telegram, ditambah tes RLS/RPC di Postgres lokal (PGlite) untuk tiga tingkat akses. Function sendiri (Deno) belum diuji di lokal; uji dengan curl setelah deploy:

```powershell
curl -X POST https://PROJECT_REF.supabase.co/functions/v1/ingest -H "x-api-key: DEVICE_API_KEY" -H "content-type: application/json" -d "{\"deviceId\":\"ecosense-01\",\"waterHeightCm\":120,\"ph\":7.1,\"turbidityNtu\":10}"
```

Hasil yang benar: `{"ok":true}` dengan status 201. Key salah menghasilkan 401, data rusak 400.
