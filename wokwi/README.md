# Simulasi Wokwi

ESP32 + HC-SR04 (tinggi air), dua potensiometer (pH dan kekeruhan), tombol (pulsa debit), DHT22, LCD, LED, dan buzzer.
Data dikirim tiap 10 detik lewat **HTTPS POST** ke Edge Function `ingest` di Supabase.

## Pakai

1. Buka proyek Wokwi Anda, ganti `sketch.ino`, `diagram.json`, dan `libraries.txt` dengan file di folder ini.
2. Di bagian atas `sketch.ino` isi:
   - `SUPABASE_INGEST_URL`: `https://PROJECT_REF.supabase.co/functions/v1/ingest`
   - `DEVICE_API_KEY`: sama dengan secret `DEVICE_API_KEY` di Supabase.
   Proyek Wokwi yang publik bisa dibaca siapa saja, jadi pakai key khusus simulasi yang mudah diganti.
3. Tekan Play. Di Serial Monitor harus muncul `HTTP status: 201 (OK)` tiap 10 detik.
   Jika muncul `HTTP gagal`, lihat bagian "Jika HTTPS gagal".

Library: ArduinoJson, LiquidCrystal_I2C, dan "DHT sensor library for ESPx". `HTTPClient` dan `WiFiClientSecure` sudah ada di core ESP32.

## Mengubah data lewat Serial Monitor

Slider part di Wokwi tidak selalu terbaca firmware, jadi ketik perintah ini di kotak input Serial Monitor lalu Enter:

| Perintah | Efek |
| --- | --- |
| `D20` | Jarak sensor 20 cm. Tinggi air = 400 − 20 = 380 cm |
| `D390` | Air hampir kosong (10 cm), alarm air rendah |
| `D0` | Waduk penuh (400 cm), animasi meluap |
| `P5.2` / `P9` | pH di luar rentang aman |
| `U80` | Kekeruhan 80 NTU, air di dashboard menjadi keruh |
| `F3.2` | Debit 3,2 L/menit (volume ikut bertambah) |
| `T30` / `H55` | Suhu / kelembapan |
| `R` | Kembali ke sensor simulasi |

Knob pH memakai seluruh rentang 0–14: kiri asam, **tengah = pH 7**, kanan basa. Knob kekeruhan: kiri = 0 NTU (jernih), kanan = 100 NTU; batas aman bawaan 50 NTU, jadi posisi sekitar 15% memberi air jernih. Tinggi waduk di sketch (`RESERVOIR_HEIGHT_CM = 400`) harus sama dengan nilai di pengaturan admin dashboard.

## Jika HTTPS gagal

Dokumentasi Wokwi menyebut HTTPS didukung, tetapi catatan lama di repo ini mencatat koneksi TLS ditolak. Hasilnya bisa berbeda per sesi.
Jalur cadangan: simulator mengirim ke broker MQTT publik, dan `backend/src/mqtt.js` di PC Anda meneruskannya ke function `ingest`.
Jalur ini butuh PC yang menyala, jadi pakai hanya jika HTTPS tidak bisa. Sketch versi MQTT ada di riwayat git (`git log -- wokwi/sketch.ino`).

## Keterbatasan simulator

- Pada sesi Wokwi anonim, nilai slider HC-SR04 dan DHT22 kadang tidak terbaca firmware. Gunakan perintah Serial di atas, atau masuk ke akun Wokwi lalu simpan proyeknya.
- Potensiometer kadang perlu reload dan Play ulang agar posisi knob terbaca saat boot pertama.
- Debit hanya naik jika tombol diklik (satu klik = satu pulsa), atau pakai `F<angka>`.
