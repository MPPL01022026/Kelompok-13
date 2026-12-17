# Warung Bu Pita — Dashboard Digital Twin

Dashboard monitoring produksi, persediaan, dan penjualan warung jajanan di teras rumah Bu Pita,
dengan denah 3D interaktif (Three.js). Klik zona di denah untuk melihat datanya; catatan digital
dibandingkan dengan hitungan fisik (Cek Kesesuaian).

## Menjalankan

```bash
npm install
npm run dev
```

Tes: `npm test` · Build produksi: `npm run build` (hasil di folder `dist`).

## Database (Supabase)

Tanpa konfigurasi, web memakai **data contoh** (data disimpan hanya di browser).
Untuk memakai database sungguhan:

1. Buat project gratis di supabase.com.
2. Buka **SQL Editor**, jalankan berurutan: `supabase/schema.sql`, `supabase/seed.sql`, `supabase/peran.sql`,
   `supabase/data-bulan.sql`, `supabase/input-operator.sql`, `supabase/simulasi.sql`, `supabase/kendali.sql`,
   lalu `supabase/geser-tanggal.sql` (sekali saja: data contoh digeser sampai hari ini).
3. **Authentication → Users → Add user**: buat dua akun (centang *Auto Confirm User*), lalu beri peran
   lewat SQL di bagian bawah `supabase/peran.sql` (ganti emailnya). Matikan pendaftaran publik di
   **Authentication → Sign In / Providers → Email → Allow new users to sign up**.
3. Salin `.env.example` menjadi `.env`, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`
   (Project Settings → API). Jangan pernah memakai `service_role` key.
4. Jalankan ulang `npm run dev`. Data kini dibaca dan disimpan di Supabase.

Tabel: `produk`, `cek_kesesuaian`, `penjualan_harian`, `penjualan_jam`, `pengaturan`.
Pengunjung boleh membaca semua tabel, tetapi hanya boleh mengubah kolom `fisik` dan `catatan`
di `cek_kesesuaian` lewat form **Catat hitungan fisik** (halaman Cek Kesesuaian/Produksi/Persediaan/Penjualan).
Perubahan langsung tampil di dashboard (Supabase Realtime).

## Struktur

- `src/data.js` — satu-satunya pintu data (Supabase atau data contoh)
- `src/data-contoh.js` — data contoh yang dipakai tanpa Supabase
- `src/scene.js` — memuat model 3D teras warung (Three.js) dan menambahkan klik, label, warna status zona,
  serta efek kendali (api kompor, lampu, etalase, kursi, tabung gas, papan TUTUP)
- `src/perangkat.js` — aturan kendali warung (buka/tutup, lampu, kompor, suhu minyak, katup gas) untuk kartu Kendali di Beranda (Operator & Pemilik); statusnya bersama lewat `supabase/kendali.sql`
  direkonstruksi dari omzet per jam dan data produksi/penjualan, lalu ditampilkan di denah 3D
- `blender/denah_warung.blend` — file model 3D (Blender). Nama objek zona (`zona_gudang_stok`, `zona_persiapan`,
  `zona_penggorengan`, `zona_etalase`, `zona_uang`) harus sama dengan id zona di `src/data.js`
- `src/assets/denah-warung.glb` — hasil ekspor model (File → Export → glTF 2.0) yang dimuat web. Setelah mengubah
  model di Blender, ekspor ulang ke file ini
- `src/main.js`, `src/style.css` — tampilan & interaksi
- `src/tanya.js` — "Tanya sistem" (berbasis kata kunci, bisa dikembangkan lagi)
- `supabase/` — skema & data awal database
