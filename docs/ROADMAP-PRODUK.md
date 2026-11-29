# Roadmap Produk SORTIK

> Dicatat: 29 November 2026. Dokumen hidup: perbarui setiap ada keputusan baru.

## Visi

SORTIK menjadi **layanan untuk banyak toko elektronik kecil–menengah** yang operasionalnya masih manual.
Tujuannya memudahkan tiga pihak sekaligus: **pembeli** (cepat menemukan barang), **staff** (pesanan dan stok
rapi), dan **pemilik toko** (tahu kondisi penjualan dan keuangan).

## Keputusan bisnis

- **Gratis untuk toko pada tahap awal.** Belum ada paket berlangganan. Tujuannya mendapatkan toko pengguna,
  bukti manfaat, dan masukan nyata dulu.
- Konsekuensinya, pilih fitur dan integrasi yang **tidak membebani biaya per toko**. Integrasi yang bertarif
  per pesan atau per transaksi ditunda, atau dibuat opsional dengan biaya ditanggung toko yang mau memakainya.
- Biaya yang tetap ditanggung tim SORTIK: hosting server dan database, domain, dan waktu pendampingan toko.
- Model berbayar dipikirkan nanti, setelah ada toko aktif dan jelas fitur mana yang paling dihargai.

## Kondisi saat ini (titik awal)

- Data katalog, stok, dan denah rak **sudah bisa diakses tanpa login** di server, tetapi halaman pembeli
  langsung mengarahkan ke halaman masuk (`public/assets/js/core/store.js`).
- Sistem dirancang untuk **satu toko saja** (tabel `toko` dikunci satu baris).

## Daftar ide

### 1. Mode tamu: cari letak barang tanpa login (prioritas pertama)
- Pembeli bisa melihat katalog, mencari, dan melihat letak rak tanpa akun. Login baru diminta saat checkout.
- QR code di pintu masuk dan kasir yang membuka halaman pencarian toko.
- Mode kiosk untuk tablet di dalam toko (hanya pencarian dan denah).
- Rak tujuan disorot di denah, plus petunjuk teks (contoh: "Lantai 1, rak B3, tingkat atas").
- Biaya: **gratis**, hanya perubahan aplikasi.

### 2. Satu sistem untuk banyak toko (multi-toko), gratis
- Tiap toko punya link sendiri (contoh: `sortik.id/toko-maju`) dengan data yang terpisah.
- Panel super-admin SORTIK untuk mendaftarkan dan memantau toko.
- **Tanpa paket berlangganan dulu.** Semua fitur terbuka untuk semua toko.
- Perlu batas wajar pemakaian (jumlah foto, ukuran unggahan) agar biaya hosting tetap terkendali.
- Ini perubahan teknis terbesar. Kerjakan setelah terbukti di 1–2 toko percontohan.

### 3. Onboarding mudah untuk toko yang belum melek teknologi
- Impor barang dari Excel/CSV.
- Tambah barang lewat foto HP dan scan barcode.
- Template denah (toko kecil, ruko 2 lantai, dll).
- Cetak label QR untuk rak dan produk.
- Pendampingan pemasangan oleh tim SORTIK, **gratis** pada tahap percontohan.
- Biaya: gratis (fitur aplikasi), kecuali waktu tim untuk pendampingan.

### 4. Menyesuaikan kebiasaan toko di Indonesia
- **WhatsApp versi gratis dulu:** tombol "Tanya stok via WA" dan kirim status pesanan lewat link `wa.me`
  (dibuka manual oleh staff atau pembeli). WhatsApp Business API yang otomatis dikenai biaya per pesan,
  jadi ditunda.
- **Login:** tetap email + kata sandi dulu. OTP lewat WA/SMS dikenai biaya per pesan, jadi ditunda.
- **Pembayaran:** tetap transfer + unggah bukti, ditambah **QRIS statis milik toko** (gambar QR toko
  ditampilkan saat checkout) yang gratis. Payment gateway dengan konfirmasi otomatis dikenai potongan per
  transaksi, jadi jadikan opsional di kemudian hari.
- Ringan di HP Android murah dan bisa dipasang seperti aplikasi (PWA). Biaya: gratis.

### 5. Kasir offline sederhana
- Mencatat penjualan langsung di toko (scan barcode, bayar, stok berkurang) supaya stok online tetap akurat.
- Biaya: gratis, hanya perubahan aplikasi.

### 6. Fitur khas toko elektronik
- Nomor seri dan pengecekan garansi.
- Penerimaan servis/perbaikan beserta status dan kabar ke pelanggan (lewat link WA gratis).
- Info kecocokan (contoh: charger cocok untuk HP apa) dan perbandingan spesifikasi.
- Biaya: gratis, hanya perubahan aplikasi.

### 7. Insight untuk pemilik toko
- Kata yang dicari tapi barangnya tidak ada (sinyal permintaan untuk kulakan).
- Barang terlaris, barang lama tidak laku, peringatan stok menipis.
- Pencatatan barang masuk dari supplier agar perhitungan laba lebih akurat.
- Multi-cabang untuk toko yang berkembang.
- Biaya: gratis, hanya perubahan aplikasi.

## Ditunda karena berbiaya per pemakaian

| Fitur | Alasan ditunda | Pengganti gratis sementara |
|---|---|---|
| Notifikasi WhatsApp otomatis | Bertarif per pesan | Link `wa.me` yang dibuka manual |
| Login OTP WA/SMS | Bertarif per pesan | Email + kata sandi |
| Payment gateway (QRIS dinamis) | Potongan per transaksi | Transfer + bukti, QRIS statis toko |

## Urutan pengerjaan

1. **Percontohan (1–2 toko):** mode tamu, QR toko, impor Excel, link WA, QRIS statis, kasir offline sederhana.
2. **Layanan gratis multi-toko:** multi-toko, panel super-admin, onboarding, batas wajar pemakaian.
3. **Tumbuh:** garansi dan servis, insight pencarian, multi-cabang. Baru kemudian evaluasi model berbayar
   dan integrasi berbiaya.
