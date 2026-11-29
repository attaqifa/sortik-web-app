/* Beranda pembeli — etalase depan, pesanan berjalan, kategori, diskon, dan produk baru. */

/* ---------- etalase depan: sapaan + nama toko + produk unggulan ---------- */
const adaStok = db.produk.filter((p) => p.stok > 0)
  .sort((a, b) => b.terjual - a.terjual || b.id - a.id);
/* satu sorotan tetap (bukan banner berputar): diskon terbesar, kalau tidak ada → terlaris;
   wajib punya foto. Produk diskon lain sudah tampil di etalase "Sedang diskon". */
const sorotan = [...adaStok.filter((p) => p.diskon > 0).sort((a, b) => b.diskon - a.diskon), ...adaStok.filter((p) => !p.diskon)]
  .find((p) => galeriProduk(p)[0]);

const tamu = db.akun.id == null;

/* popular shortcuts under the search box: categories with the most products in stock */
const populer = db.kategori
  .map((k) => [k, adaStok.filter((p) => p.kategori === k.id).length])
  .filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);

isi("hero", `<div class="heroTeks">
  <h2>Cari barangnya,<br>langsung tahu <span>raknya</span>.</h2>
  <p>${tamu ? "" : `Halo, <b>${esc(db.akun.nama.split(" ")[0])}</b>! `}${tamu ? "Ketik nama barangnya. Harga, stok, dan raknya langsung muncul." : "Mau cari apa hari ini?"}</p>
  <form class="herocari" action="cari.html" method="get" role="search">
    <span class="ikon" data-lucide="search"></span>
    <input type="search" name="q" placeholder="Cari charger, kabel, lampu…" aria-label="Cari barang" autocomplete="off">
    <button type="submit">Cari</button>
  </form>
  <div class="herosaran">
    ${populer.map((k) => `<a href="cari.html?kat=${encodeURIComponent(k.id)}">${esc(k.nama)}</a>`).join("")}
  </div>
  <div class="herofakta">
    <span><span class="ikon" data-lucide="clock"></span>${esc(db.toko.jam || "Buka setiap hari")}</span>
  </div>
</div>
${sorotan ? `<a class="heroBanner" href="produk.html?id=${sorotan.id}" title="Lihat ${esc(sorotan.nama)}">
  <img src="${urlGambar(galeriProduk(sorotan)[0])}" alt="${esc(sorotan.nama)}">
  <div class="heroTag"><span>${sorotan.diskon ? `Diskon ${sorotan.diskon}%` : "Pilihan toko"}</span><b>${esc(sorotan.nama)}</b><em>${rp(hargaJual(sorotan))}${sorotan.diskon ? ` <s>${rp(sorotan.harga)}</s>` : ""}</em></div>
</a>` : ""}`);

/* ---------- pengunjung: tiga langkah belanja + ajakan buat akun gratis ---------- */
el("tamuWrap").hidden = !tamu;
if (tamu) isi("tamuWrap", `<ol class="langkah" aria-label="Cara belanja">
    <li><span class="titik"><span class="ikon" data-lucide="search"></span></span><b>Cari barang</b></li>
    <li><span class="titik"><span class="ikon" data-lucide="map-pin"></span></span><b>Lihat raknya</b></li>
    <li><span class="titik"><span class="ikon" data-lucide="shopping-bag"></span></span><b>Pesan &amp; ambil</b></li>
  </ol>
  <div class="ajak">
    <b>Mau pesan dari HP?</b>
    <p>Cukup nama, email, dan kata sandi.</p>
    <div class="aksi">
      <a class="btn primary" href="../auth/daftar.html?kembali=index.html">Daftar gratis</a>
      <a class="btn" href="${keMasuk()}">Masuk</a>
    </div>
  </div>`);

/* ---------- pesanan berjalan: strip ringkas, hanya bila ada ---------- */
const jalan = pesananku().filter(aktif).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
el("berjalanWrap").hidden = !jalan.length;
isi("pesanan", jalan.slice(0, 4).map((o) => {
  const p = produkById(o.items[0].produk);
  return `<a href="pesan.html?id=${o.id}">
    <div class="thumb">${fotoHTML(p)}</div>
    <div><b>${esc(p.nama || "-")}${o.items.length > 1 ? ` + ${o.items.length - 1}` : ""}</b>
      <span class="meta"><em class="${STATUS[o.status] || ""}">${ikonStatus(o.status)}${esc(o.status)}</em>${o.lunas ? rp(o.total) : `<em class="wait">Belum dibayar</em>`}</span></div>
  </a>`;
}).join(""));

/* ---------- kategori: satu tempat saja, tautan ke Cari ---------- */
isi("kategori", db.kategori.map((k) => `<a class="cat" href="cari.html?kat=${encodeURIComponent(k.id)}">${ikonKategori(k)}<span>${esc(k.nama)}</span></a>`).join(""));

/* ---------- etalase sedang diskon: paling besar diskon dulu ---------- */
const promo = db.produk.filter((p) => p.diskon > 0).sort((a, b) => b.diskon - a.diskon);
el("promoWrap").hidden = !promo.length;
isi("promo", promo.slice(0, 8).map(kartu).join(""));

/* ---------- produk terbaru ---------- */
isi("baru", [...db.produk].reverse().slice(0, 8).map(kartu).join("")
  || pesanKosong("package", "Belum ada produk di rak.", ["cari.html", "Buka pencarian"]));
