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

"Tirta" berarti air. Isi air di tubuhnya mengikuti persen waduk, dan lampu antenanya menunjukkan status.

| Suasana | Muncul saat | Gerakan khas |
| --- | --- | --- |
| `halo` | Landing, ajakan masuk | Melambai, sesekali melompat |
| `senang` | Kondisi normal | Melompat dan menciprat |
| `waspada` | Air rendah | Gemetar, memeluk perut, melirik |
| `meluap` | Hampir penuh atau meluap | Panik, air menyembur dari ujung kepala |
| `keruh` | pH atau kekeruhan di luar batas | Lesu, cegukan, air cokelat |
| `tidur` | Offline atau belum ada data | Mendengkur, gelembung ingus, Zzz |

- Mesin animasi: `web/src/lib/tirta.ts` (pegas, tanpa dependensi). Komponen: `web/src/components/mascot.tsx`.
- Mata mengikuti kursor. Klik memicu salto (atau lompatan kecil saat kondisi waduk buruk).
- "Kurangi gerakan" di perangkat pengguna menghasilkan pose diam. Animasi berhenti saat di luar layar.
- Gambar diam untuk Telegram atau dokumen: `web/public/mascot/tirta-*.svg` dan `.png`.

### Versi Rive

`rive/tirta` adalah rancangan awal di Rive dan **tidak dipakai situs**: pada paket gratis, pemutarnya menampilkan layar pembuka Rive sekitar 2 detik. Pratinjau: `rive rive/tirta`.
