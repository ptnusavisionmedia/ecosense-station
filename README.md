# EcoSense Station

Pemantauan waduk: tinggi air, pH, kekeruhan, debit, suhu, dan kelembapan.
ESP32 (atau simulasi Wokwi) mengirim data, dashboard web menampilkannya langsung dengan animasi waduk,
dan bot Telegram mengabari saat ada alarm.

```
ESP32 / Wokwi --HTTPS--> Supabase (Postgres + Edge Functions) --Realtime--> web di Vercel
                                   |                                           ^ publik: lihat saja
                                   +--> Telegram (alarm, /status, /histori)    + admin: ubah ambang batas
```

| Folder | Isi |
| --- | --- |
| `web/` | Dashboard: Vite + React + TypeScript, [shadcn/ui](https://ui.shadcn.com) + Tailwind, grafik [Apache ECharts](https://echarts.apache.org). Dihosting di Vercel. |
| `supabase/` | Skema database, Edge Function `ingest` / `telegram` / `watchdog`, dan tes. Lihat [supabase/README.md](supabase/README.md). |
| `wokwi/` | Sketch dan diagram simulasi. Lihat [wokwi/README.md](wokwi/README.md). |
| `firmware/esp32-wifi/` | Firmware untuk ESP32 fisik (masih memakai API backend lama). |
| `backend/` | Backend Express + SQLite lama. Cadangan untuk mode lokal dan jembatan MQTT. |
| `mobile_app/` | Aplikasi Flutter. Masih memakai API backend lama. |

## Coba dashboard sekarang (tanpa Supabase)

```powershell
npm run web:install
npm run web
```

Buka `http://127.0.0.1:5173/`. Selama `VITE_SUPABASE_URL` kosong, dashboard memakai data contoh.
Skenario waduk lain (untuk akun member): `?demo=low`, `?demo=full`, `?demo=overflow`, `?demo=turbid`, `?demo=offline`.

## Pasang sungguhan

1. Siapkan Supabase: ikuti [supabase/README.md](supabase/README.md).
2. Tempel `wokwi/sketch.ino` ke proyek Wokwi, isi URL dan key, lalu tekan Play.
3. Deploy ke Vercel: impor repo ini. `vercel.json` sudah berisi perintah build (`web/` dibangun dengan Vite, hasilnya `web/dist`). Isi variabel lingkungan di Vercel: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, dan `VITE_TELEGRAM_BOT` (lihat `web/.env.example`). Rewrite ke `index.html` untuk rute SPA sudah ada di `vercel.json`.

## Tiga tingkat akses

| | Tamu (tanpa login) | Member (terdaftar) | Admin |
| --- | --- | --- | --- |
| Statistik harian (rata-rata, terendah, tertinggi, pemakaian air, jumlah peringatan) | ya | ya | ya |
| Waduk langsung, nilai terkini, status online | tidak | ya | ya |
| Riwayat detail, tabel, CSV | tidak | ya | ya |
| Daftar peringatan | tidak | ya | ya |
| Tautkan Telegram dan terima notifikasi | tidak | ya | ya |
| Ubah ambang batas waduk | tidak | tidak | ya |

- **Tamu** memilih "Masuk tanpa login" di halaman masuk. Database tidak mengizinkan tamu membaca data mentah sama sekali; hanya fungsi `get_public_stats` (agregat per hari).
- **Member** mendaftar dengan email dan password lalu mengonfirmasi email. Akun hanya aktif setelah konfirmasi.
- **Admin** dibuat dari Dashboard Supabase (lihat `supabase/README.md`). Tidak bisa didapat lewat pendaftaran.
- **Telegram** ditautkan per akun: menu Akun > Buat kode, lalu kirim `/start KODE` ke bot. Kode berlaku 10 menit dan sekali pakai.

Halaman: `/` landing, `/masuk`, `/daftar`, `/app/statistik`, `/app/ringkasan`, `/app/riwayat`, `/app/peringatan`, `/app/akun`, `/app/pengaturan`.

Mode contoh (tanpa Supabase) mensimulasikan akun: email berawalan `admin` menjadi admin, email lain menjadi member, password bebas.

## Tes

```powershell
npm test
```
