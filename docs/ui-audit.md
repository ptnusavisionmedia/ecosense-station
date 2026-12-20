# Audit UI dan interaksi: EcoSense Station

Tanggal: 2026-12-20. Alat: ego-browser (skill `ego-browser`), dev server `web/` di `http://127.0.0.1:5173`, mode contoh (`?demo=normal`).
Ukuran uji: desktop 1280 px, HP 390 px. Tangkapan layar ada di `C:/Users/USER/ego-shots/ecosense-ui-audit/`.

Catatan: skill `impeccable` tidak terpasang di lingkungan ini (`Unknown skill`). Audit visual memakai pemeriksaan otomatis di browser (kontras WCAG, ukuran target sentuh, overflow, label) plus pengamatan tangkapan layar.

## Cacat UI

| No | Tingkat | Halaman | Temuan | Dampak |
| --- | --- | --- | --- | --- |
| U1 | Sedang | Landing (terang) | Teks abu-abu sekunder (`text-muted-foreground`) kontras **4,42:1**, di bawah 4,5:1 WCAG AA. Mengenai deskripsi, tautan kecil, dan keterangan ilustrasi. | Sulit dibaca, gagal AA |
| U2 | Sedang | Riwayat | Pill "kondisi pada jam sekian" yang melayang saat hover **menutupi judul halaman** ("Riwayat"). | Judul dan header tertutup saat mengarahkan kursor |
| U3 | Sedang | Ringkasan (gelap & terang) | Label garis ambang ("Batas rendah 15 cm") dan label pH/Kekeruhan di atas air biru, kontras rendah. | Label sulit dibaca |
| U4 | Rendah | Semua halaman | Target sentuh di bawah 32 px: tautan navigasi landing (`Fitur`, `Cara kerja`, `Akses`, `Tanya jawab`, `Masuk`, `Daftar`) tinggi ±20 px; tautan "Lihat statistik tanpa login" ±18 px; logo di header 24 px tinggi. | Sulit disentuh di HP (target minimal 44 px disarankan) |
| U5 | Rendah | Statistik (HP) | Tombol "Tampilkan tabel" ±28 px tinggi. Pada HP tombol buka menu hanya 28×28 px. | Sulit ditekan |
| U6 | Rendah | Login / daftar | Pesan galat "Password minimal 8 karakter" tidak pernah tampil: validasi bawaan browser (`minLength`) mencegah pengiriman lebih dulu, dan pesan native berbahasa Inggris ("Please lengthen this text…"). | Campuran bahasa, pesan galat kustom tidak terlihat |
| U7 | Rendah | Login (layar lebar) | Dalam layar dua kolom, kolom kiri penuh tapi form terpusat di area besar; tautan "Beranda" dan logo tidak sejajar dengan judul form. | Tata letak terasa kosong |
| U8 | Rendah | Landing | Judul hero dan paragraf memakai dua warna teks berbeda di terang, paragraf ±4,4:1 (lihat U1). | Sama dengan U1 |
| U9 | Rendah | Statistik (HP) | Kadang tertinggal teks "Memuat grafik…" beberapa detik sebelum grafik muncul (chunk ECharts lazy). | Persepsi lambat |
| U10 | Info | Ringkasan | Pada layar sempit, bagian waduk tidak diberi ukuran maksimum sehingga tinggi kartu panjang di HP. | Layar lebih panjang dari perlu |

Tidak ditemukan: overflow horizontal di halaman mana pun (desktop maupun HP), tombol tanpa nama aksesibel, input tanpa label, lebih dari satu h1 per halaman, gambar tanpa label.

## Interaksi: yang berfungsi

| Fitur | Hasil uji |
| --- | --- |
| Navigasi landing (Masuk, Daftar, jangkar Fitur/Akses/Tanya jawab) | Berfungsi |
| Login salah password | Pesan "Email atau password salah." muncul, tetap di /masuk |
| Login benar sebagai member | Masuk ke /app/ringkasan, sidebar dan lencana email/peran tampil |
| Menu terkunci untuk tamu (Ringkasan, Riwayat, Peringatan, Akun) | Tampil dengan ikon gembok, diarahkan ke kartu ajakan masuk |
| Tema terang/gelap | Berfungsi, tersimpan, tidak berkedip saat muat ulang |
| Grafik ECharts: hover dan tooltip | Berfungsi. Garis penunjuk dan tooltip mengikuti kursor |
| Tombol rentang waktu, unduh CSV, tampilkan tabel | Tombol ada dan berfungsi |
| Slider "Coba" (mouse dan keyboard panah kiri/kanan) | Berfungsi. Nilai dan waduk berubah, teks keluaran "284 cm (contoh)" ikut berubah |
| Keluar dari akun | Kembali ke landing (/) |
| Validasi daftar: password tidak sama | Pesan "Ulangi password tidak sama." |
| Daftar email yang sudah ada | Pesan "Email sudah terdaftar." (mode contoh: email `ada@contoh.id`) |
| Menu HP | Panel samping terbuka, tautan berfungsi |
| Fokus keyboard (Tab) | Terlihat, memakai outline bawaan browser (`auto`), belum diberi gaya khusus |

## Interaksi: yang belum atau tidak bisa

| Fitur | Status |
| --- | --- |
| Navigasi keyboard pada grafik ECharts (panah kiri/kanan) | Tidak ada. Grafik berbasis kanvas; hanya tabel dan CSV sebagai padanan |
| Pembacaan layar pada grafik | Hanya `aria-label` pada wadah; isi data tidak dibacakan |
| Pill hover di HP | Tidak ada perilaku sentuh (hover tidak berlaku); pengguna sentuh tidak bisa melihat kondisi pada waktu tertentu |
| Validasi galat kustom (U6) | Dikalahkan validasi bawaan browser |
| Email konfirmasi, tautan Telegram sungguhan | Tidak bisa diuji di mode contoh (butuh Supabase) |

## Rencana perbaikan

1. U1, U8: naikkan kontras teks sekunder terang (target 4,5:1+).
2. U2: pindahkan pill hover ke bawah layar, tidak menutupi header.
3. U3: beri latar semi-transparan pada label di atas air.
4. U4, U5: perbesar target sentuh minimal 40–44 px.
5. U6: matikan validasi `minLength` bawaan (`noValidate`) dan tampilkan galat kustom berbahasa Indonesia.
6. U9: tampilkan kerangka (skeleton) pada statistik sampai chunk siap.
7. Restyle: tampilan gelap bergaya Linear (latar hampir hitam, garis tipis, aksen indigo, huruf Inter, judul rapat).

## Status setelah perbaikan (verifikasi ulang di ego-browser, 2026-12-20)

| No | Status | Catatan |
| --- | --- | --- |
| U1 / U8 | Selesai | Kontras teks sekunder terang naik. Pemeriksaan ulang: 0 teks di bawah 4,5:1 di landing (mode terang maupun gelap). |
| U2 | Selesai | Pill hover pindah ke bawah layar. Tidak lagi menutupi judul (`overlapsH1: false`). Masih menutupi sebagian grafik paling bawah saat aktif; sifatnya sementara. |
| U3 | Selesai | Label waduk memakai halo (stroke) sesuai tema, terbaca di atas air. |
| U4 | Sebagian | Tautan navigasi dan tombol sudah min. 40 px. Logo dan pill "Baru" masih 24 dan 36 px. |
| U5 | Selesai | Pemicu menu HP 40 px. Tombol "Tampilkan tabel" 40 px. |
| U6 | Selesai | Validasi bawaan dimatikan (`noValidate`). Galat kustom "Password minimal 8 karakter." tampil. |
| U7 | Belum | Tata letak login tidak diubah. |
| U9 | Selesai | Teks "Memuat grafik…" diganti kerangka (skeleton) pulsa. |
| U10 | Belum | Tidak diubah. |

Restyle mengikuti arah Linear: tema gelap sebagai default, latar hampir hitam (#08090a), garis tipis, aksen indigo (#5e6ad2), huruf Inter, judul tebal dengan jarak huruf rapat, sorotan radial di hero, dan tombol pil.
Yang tidak disalin dari Linear: merek, ikon, animasi, dan susunan halaman persisnya. Gaya ini diterapkan sebagai pendekatan visual, bukan replika.

Interaksi yang masih terbatas (tidak berubah): grafik ECharts tetap tidak bisa dioperasikan lewat keyboard; pill hover tidak berlaku di layar sentuh.
