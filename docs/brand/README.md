# Logo EcoSense Station

Dibuat dengan VectorCraft (CLI `vectorcraft-cli run`). Konsep: tetesan air yang separuh bawahnya terisi dengan permukaan bergelombang, seperti tampang waduk. Warna merek indigo `#5e6ad2`, putih untuk gambar.

| Berkas (di `web/public/`) | Kegunaan |
| --- | --- |
| `brand/logo-mark.svg` | Lencana (ikon) utama, 256 x 256 |
| `brand/logo-lockup-on-dark.svg` | Lencana + nama, teks terang, untuk latar gelap |
| `brand/logo-lockup-on-light.svg` | Lencana + nama, teks gelap, untuk latar terang |
| `brand/logo-mark-192.png`, `logo-mark-512.png` | Ikon PWA / media sosial |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | Ikon tab dan layar utama |

Teks pada lockup sudah diubah menjadi kurva (huruf Inter SemiBold), jadi tidak butuh font terpasang.
Komponen React: `web/src/components/brand.tsx` (`LogoMark`, `Brand`).

## Membuat ulang

```powershell
& "C:\Program Files\ArtCraft\VectorCraft\vectorcraft-cli.exe" run --commands docs/brand/logo-mark.commands.json
node docs/brand/make-lockup.cjs web/public/brand
```

Jalur keluaran di `logo-mark.commands.json` memakai alamat mutlak proyek ini; ubah bila dipindah.

## MCP VectorCraft

Server MCP sudah termasuk di aplikasi (`vectorcraft-cli mcp`), tanpa unduhan terpisah. Terdaftar di Claude Code cakupan lokal proyek ini, dibatasi membaca dan menulis hanya di folder proyek:

```powershell
claude mcp add vectorcraft --scope local -- "C:\Program Files\ArtCraft\VectorCraft\vectorcraft-cli.exe" mcp --headless --automation-read-root "<folder proyek>" --automation-write-root "<folder proyek>"
```

Alatnya muncul di sesi Claude Code berikutnya.

## Maskot: Tirta

"Tirta" berarti air. Tubuhnya tetesan air tembus pandang dan isi airnya mengikuti kondisi waduk. Antenanya adalah sensor, warna lampunya menunjukkan status.

| Ekspresi (`web/public/mascot/tirta-*.svg` dan `.png`) | Dipakai saat |
| --- | --- |
| `halo` | Menyapa: landing, kartu ajakan masuk |
| `senang` | Kondisi normal, tidak ada peringatan, daftar berhasil |
| `waspada` | Air rendah |
| `meluap` | Air hampir penuh atau meluap |
| `keruh` | pH atau kekeruhan di luar batas |
| `tidur` | Perangkat offline atau belum ada data |

Buat ulang dengan `node docs/brand/make-mascot.mjs` (butuh VectorCraft). Komponen React: `web/src/components/mascot.tsx`.

## Animasi Tirta (Rive)

Sumber: `rive/tirta/scene.rml`. Pratinjau: `rive rive/tirta`. Contoh semua suasana: `tirta-rive-suasana.png`.

| Data (view model `Tirta`) | Arti |
| --- | --- |
| `level` (0-100) | Persen isi waduk, menggerakkan permukaan air di tubuhnya |
| `mood` (0-5) | menyapa, senang, waspada, meluap, keruh, tidur |
| `sentuh` (trigger) | Terpicu saat Tirta diklik, lalu ia melompat |

Terbitkan (perlu `rive login`): `rive rive/tirta --publish`, lalu salin `rive/tirta/build/tirta.riv` ke `web/public/mascot/tirta.riv`. Situs memakai gambar SVG selama memuat atau jika berkas gagal dimuat. Paket Rive saat ini menampilkan layar pembuka Rive sekitar 2 detik; hilang jika workspace ditingkatkan lalu berkas diterbitkan ulang.
MCP editor Rive: `http://127.0.0.1:9791/mcp`, aktif selama aplikasi Rive terbuka.
