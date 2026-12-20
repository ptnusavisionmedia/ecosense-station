# Product

## Tujuan

Dashboard pemantauan waduk yang bisa dibaca sekilas: berapa penuh, apakah airnya baik, dan apa yang perlu dilakukan.
Pengguna utama adalah pengelola waduk/tandon dan siapa pun yang diberi link. Satu perangkat (`ecosense-01`).

## Prinsip

1. **Waduk sebagai pusat.** Tinggi air digambar sebagai penampang waduk beranimasi, bukan hanya angka.
2. **Setiap angka punya arti.** Nilai selalu disertai status (aman / di luar batas) dengan ikon dan teks, tidak hanya warna.
3. **Minimalis.** Satu halaman, satu warna utama (biru air), merah dan kuning hanya untuk peringatan.
4. **Interaktif.** Arahkan kursor ke grafik mana pun: semua grafik menunjuk waktu yang sama dan ringkasan kondisi waduk pada saat itu muncul.
5. **Jujur soal data.** Perangkat offline tampak offline. Celah data tidak disambung garis. Mode contoh diberi label.

## Peran

- **Tamu** (masuk tanpa login): hanya statistik harian. Tidak melihat monitoring langsung.
- **Member** (daftar dengan email, wajib konfirmasi): monitoring langsung, riwayat detail dan CSV, peringatan, tautan Telegram.
- **Admin** (ditetapkan pengelola): semua fitur member, plus mengubah ambang batas.

Pembatasan ditegakkan di database (RLS), bukan hanya disembunyikan di tampilan.

## Arsitektur

Vercel (React + Vite) → Supabase (Postgres, Realtime, Auth, Edge Functions) → Telegram. Tidak ada server yang harus selalu menyala.
Detail di `README.md` dan `supabase/README.md`.

## Tampilan

Komponen shadcn/ui (Tailwind) dan grafik Apache ECharts. Gaya mengikuti linear.app: netral, garis tipis, tombol pil, dan warna hanya untuk air dan status. Landing selalu gelap; dashboard bisa terang atau gelap lewat tombol tema. Tangkapan layar di `web/public/shots` diambil dari dashboard mode contoh; ambil ulang bila tampilannya berubah. Kontras teks minimal 4,5:1, target sentuh minimal 44 px,
`prefers-reduced-motion` dihormati, grafik punya padanan tabel dan unduhan CSV (grafik kanvas tidak bisa dioperasikan dengan keyboard).
