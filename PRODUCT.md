# Product

## Tujuan

Dashboard pemantauan waduk yang bisa dibaca sekilas: berapa penuh, apakah airnya baik, dan apa yang perlu dilakukan.
Pengguna utama adalah pengelola waduk/tandon dan siapa pun yang diberi link. Satu perangkat (`ecosense-01`).

## Prinsip

1. **Waduk sebagai pusat.** Tinggi air digambar sebagai penampang waduk beranimasi, bukan hanya angka.
2. **Setiap angka punya arti.** Nilai selalu disertai status (aman / di luar batas) dengan ikon dan teks, tidak hanya warna.
3. **Minimalis.** Satu halaman, satu warna utama (biru air), merah dan kuning hanya untuk peringatan.
4. **Interaktif.** Arahkan kursor ke grafik mana pun: semua grafik dan waduk menunjuk waktu yang sama.
5. **Jujur soal data.** Perangkat offline tampak offline. Celah data tidak disambung garis. Mode contoh diberi label.

## Peran

- Publik: hanya melihat, tanpa login.
- Admin: login email/password, mengubah ambang batas dan tinggi waduk.

## Arsitektur

Vercel (web statis) → Supabase (Postgres, Realtime, Auth, Edge Functions) → Telegram. Tidak ada server yang harus selalu menyala.
Detail di `README.md` dan `supabase/README.md`.

## Tampilan

Terang secara default, gelap mengikuti sistem atau tombol tema. Huruf sans bawaan sistem. Kontras teks minimal 4,5:1, target sentuh minimal 44 px,
`prefers-reduced-motion` dihormati, grafik bisa dioperasikan dengan keyboard (panah kiri/kanan) dan punya tabel serta unduhan CSV.
