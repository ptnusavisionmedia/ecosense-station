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
Skenario lain: `?demo=low`, `?demo=full`, `?demo=overflow`, `?demo=turbid`, `?demo=offline`.

## Pasang sungguhan

1. Siapkan Supabase: ikuti [supabase/README.md](supabase/README.md).
2. Tempel `wokwi/sketch.ino` ke proyek Wokwi, isi URL dan key, lalu tekan Play.
3. Deploy ke Vercel: impor repo ini. `vercel.json` sudah berisi perintah build (`web/` dibangun dengan Vite, hasilnya `web/dist`). Isi dua variabel lingkungan di Vercel: `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (lihat `web/.env.example`).

## Peran pengguna

- **Publik**: membuka link dan melihat semua data, tanpa login.
- **Admin**: masuk lewat tombol di pojok kanan atas untuk mengubah tinggi waduk, batas air rendah/tinggi, rentang pH, batas kekeruhan, dan batas offline. Akun admin dibuat dari Dashboard Supabase.

## Tes

```powershell
npm test
```
