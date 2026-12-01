<div align="center">

# SORTIK

**Sistem Sortir & Katalog Elektronik**

Aplikasi web toko elektronik untuk mengelola katalog, lokasi rak, pesanan, dan keuangan dalam satu sistem.

![PHP](https://img.shields.io/badge/PHP-8.3-777BB4?logo=php&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)
![Tanpa framework](https://img.shields.io/badge/framework-none-2563EB)

[Fitur](#fitur) · [Memulai](#memulai) · [Alur Pesanan](#alur-pesanan) · [Struktur Proyek](#struktur-proyek) · [Keamanan](#keamanan) · [Deployment](#deployment) · [Roadmap](#roadmap)

</div>

---

## Tentang

SORTIK menjawab tiga pertanyaan harian sebuah toko elektronik: **barang apa yang tersedia**, **di rak mana
letaknya**, dan **bagaimana status pesanannya**. Pembeli memesan lewat web, staff memprosesnya, dan admin
memantau penjualan serta keuangan.

Seluruh data (akun, sesi, keranjang, pesanan, foto) disimpan di server dan PostgreSQL. Browser tidak
menyimpan data apa pun, sehingga akun dan pesanan yang sama dapat dibuka dari perangkat mana pun.

## Fitur

**Pembeli**
- Pencarian dan filter produk dengan lokasi rak pada denah toko
- Detail produk: galeri foto, diskon, stok
- Keranjang, checkout (ambil di toko atau antar), unggah bukti transfer
- Pantau status pesanan, batalkan pesanan yang belum dibayar, riwayat pesanan

**Staff**
- Antrean pesanan: konfirmasi pembayaran dan ubah status
- Kelola produk dan kategori, termasuk foto
- Editor denah rak per lantai

**Admin**
- Semua fitur staff
- Keuangan: pendapatan, piutang, pengeluaran, laba bersih, grafik 6 bulan, ekspor CSV dan PDF
- Kelola pengguna dan peran
- Pengaturan toko: info, ongkos kirim, rekening, logo

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Frontend | HTML, CSS, JavaScript murni (tanpa framework dan tanpa proses build) |
| Backend | PHP 8.3 native, API JSON di `/api` |
| Basis data | PostgreSQL (PDO, prepared statement) |
| Ikon | [Lucide](https://lucide.dev), disimpan lokal |

## Memulai

### Prasyarat

- PHP 8.3 dengan ekstensi `pdo_pgsql`, `pgsql`, dan `fileinfo`
- PostgreSQL

Tidak membutuhkan Docker, Composer, atau Node.js untuk menjalankan aplikasi.

### Instalasi

1. Buat database, misalnya `sortik_dev`.
2. Jalankan berkas SQL berurutan pada database tersebut:

   ```bash
   psql -d sortik_dev -f backend/db/skema.sql
   psql -d sortik_dev -f backend/db/seed.sql
   ```

   Bisa juga lewat Query Tool di pgAdmin.

3. Salin konfigurasi dan isi kata sandi database:

   ```bash
   cp .env.example .env
   ```

   ```env
   DB_HOST=127.0.0.1
   DB_PORT=5432
   DB_NAME=sortik_dev
   DB_USER=postgres
   DB_PASS=
   ```

4. Jalankan server dari akar repo:

   ```bash
   php -S 127.0.0.1:8080 -t public backend/dev-router.php
   ```

5. Buka <http://127.0.0.1:8080/>.

### Alternatif: Docker Compose

`docker-compose.yml` menjalankan PostgreSQL, aplikasi (Apache + mod_php), dan Cloudflare Tunnel (opsional).

1. Salin `.env.example` ke `.env` dan isi `DB_NAME`, `DB_USER`, `DB_PASS`. `DB_HOST` diatur otomatis ke `db`.
2. Jalankan database dan aplikasi saja (tanpa tunnel):

   ```bash
   docker compose up -d db app
   ```

   Skema dibuat otomatis saat volume database pertama kali dibuat.

3. Isi data contoh bila perlu (hanya untuk pengembangan, karena kata sandi akun contoh tercantum di README ini):

   ```bash
   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < backend/db/seed.sql
   ```

4. Buka <http://127.0.0.1:8080/>.

Untuk membuka aplikasi ke internet, isi `TUNNEL_TOKEN` dan `PROXY_TEPERCAYA=1` di `.env`, lalu jalankan
`docker compose up -d`. Jangan isi data contoh pada instalasi yang dapat diakses publik; buat akun admin
sendiri dan hapus akun contoh.

### Reset kata sandi lewat email

Untuk database yang sudah ada, jalankan migrasi `backend/db/migrasi/2026-12-01-lupa-sandi.sql` sebelum memperbarui aplikasi.
Isi `RESET_APP_URL` dengan alamat publik HTTPS aplikasi, `RESET_EMAIL_FROM` dengan pengirim dari domain terverifikasi di Resend,
dan `RESEND_API_KEY` dengan kunci pengiriman. Fitur ini menggunakan ekstensi PHP `curl` yang sudah ada di image Docker.
Nonaktifkan pelacakan klik untuk domain pengirim agar tautan reset dikirim langsung.

### Akun awal

Dibuat oleh `seed.sql`. Kata sandi semua akun: `Sortik#2026`.

| Peran | Email |
|---|---|
| Admin | `admin@sortik.id` |
| Staff | `staff@sortik.id` |
| Pembeli | `budi@sortik.id`, `sari@sortik.id` |

> Ganti kata sandi dan hapus akun contoh sebelum dipakai di server sungguhan.

## Alur Pesanan

```
Checkout ──► stok dicadangkan ──► konfirmasi bayar ──► Menunggu → Diproses → Siap → Selesai
                  │
                  └─► belum dibayar > 2 hari / dibatalkan pembeli ──► Dibatalkan (stok kembali)
```

- Stok dikurangi saat checkout dan dilindungi penguncian baris, sehingga tidak terjual ganda.
- Pembayaran lewat transfer (unggah bukti) atau di kasir, dikonfirmasi staff atau admin.
- Pesanan yang belum dibayar dibatalkan otomatis setelah 2 hari (cron per jam). Pesanan yang dibatalkan
  tetap tercatat dengan status `Dibatalkan`.
- Pesanan lunas dihitung sebagai pendapatan, yang belum lunas sebagai piutang.

## Struktur Proyek

```
.
├── public/                  Frontend (satu-satunya folder yang disajikan web server)
│   ├── auth/                Masuk dan daftar
│   ├── user/                Halaman pembeli
│   ├── staff/               Halaman staff
│   ├── admin/               Halaman admin
│   └── assets/              CSS, JS, gambar
│       └── js/core/         Klien API, state tampilan, komponen UI
├── backend/
│   ├── public/index.php     Router API
│   ├── src/                 Autentikasi, koneksi DB, dan endpoint (src/api/)
│   ├── db/                  skema.sql, seed.sql, migrasi/
│   ├── cron/                Pembatalan pesanan kedaluwarsa
│   ├── tests/               Tes balapan stok
│   └── uploads/             Kosong; unggahan disimpan di tabel berkas
├── docker/                  Konfigurasi Apache untuk image Docker
├── docs/                    Dokumen produk (roadmap)
├── Dockerfile
├── docker-compose.yml       PostgreSQL + aplikasi + Cloudflare Tunnel (opsional)
└── .env.example
```

## Keamanan

- Kata sandi di-hash dengan Argon2id; sesi memakai cookie `HttpOnly` dan `SameSite=Lax` (`Secure` di HTTPS).
- Percobaan masuk dibatasi: 5 kali salah menahan percobaan berikutnya selama 60 detik per email dan IP.
- Pendaftaran dibatasi per IP per jam, dan tiap pembeli maksimal 3 pesanan belum dibayar sekaligus,
  agar stok tidak bisa ditimbun lewat pesanan yang tidak pernah dibayar.
- Peran diperiksa di server pada setiap endpoint; permintaan pengubah data wajib JSON dan diperiksa `Origin`.
- Prepared statement untuk semua query, `esc()` untuk teks pengguna, dan Content-Security-Policy tanpa skrip inline.
- Unggahan divalidasi dari isi berkas (JPG, PNG, WebP, maks. 2 MB) dan disimpan di tabel `berkas` PostgreSQL.
  Bukti transfer hanya dapat dibuka pemiliknya, staff, dan admin.
- Hanya `public/` yang disajikan; `backend/`, `.env`, dan `.git/` berada di luarnya.

## Pengujian

Tes balapan stok mengirim checkout serentak pada produk berstok kecil dan memastikan stok tidak pernah
negatif atau terjual ganda. Tes ini membuat akun uji (`@sortik.test`), jadi jalankan hanya pada database
pengembangan:

```bash
node backend/tests/balapan-stok.cjs http://127.0.0.1:8080
```

## Deployment

**Docker (Render):** `Dockerfile` memakai Apache + mod_php (`docker/sortik.conf`), bukan `php -S`.
Isi variabel `DB_*` dan `DB_SSLMODE=require` di dashboard, serta `PROXY_TEPERCAYA` (jumlah proxy di depan
aplikasi) agar pembatas login dan pendaftaran membaca IP asli pengunjung, bukan IP proxy.

**VPS** — susunan yang disarankan di server Linux:

- Nginx menyajikan `public/` dan meneruskan `/api/` ke `backend/public/index.php` lewat PHP-FPM.
- `.env` berada di luar folder web dengan hak akses terbatas; gunakan user database khusus, bukan `postgres`.
- Unggahan dan sesi disimpan di PostgreSQL, jadi server tidak perlu folder tulis untuk berkas.
- Aktifkan HTTPS.
- Jadwalkan pembatalan pesanan kedaluwarsa:

  ```cron
  0 * * * * php /var/www/sortik/backend/cron/batal_kedaluwarsa.php
  ```

## Pemecahan Masalah

| Gejala | Solusi |
|---|---|
| `php` tidak dikenali | Tambahkan PHP ke `PATH`, lalu buka terminal baru. |
| Halaman tidak ditemukan | Jalankan server dengan `-t public`, bukan `-t .`. |
| "Data gagal dimuat" | Periksa `.env` dan pastikan PostgreSQL berjalan; lihat log di terminal server. |
| Tidak bisa masuk | Pastikan `seed.sql` sudah dijalankan; tunggu 60 detik bila terkena pembatas. |

## Roadmap

Arah pengembangan produk (layanan gratis untuk banyak toko, mode tamu, dan lainnya) dicatat di
[docs/ROADMAP-PRODUK.md](docs/ROADMAP-PRODUK.md).

---

<div align="center">Dikembangkan oleh Tim SORTIK · 2026</div>
