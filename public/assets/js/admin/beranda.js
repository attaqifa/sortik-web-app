/* Beranda admin — ringkasan penjualan dan pengawasan data toko. */

el("hariIni").textContent = labelHariIni();

const lunas = db.pesanan.filter(uangMasuk);
const berjalan = db.pesanan.filter((o) => !batal(o));
const belum = db.pesanan.filter((o) => !o.lunas && !batal(o));
const nilaiSemua = berjalan.reduce((n, o) => n + nilaiPesanan(o), 0);
const pendapatan = lunas.reduce((n, o) => n + nilaiPesanan(o), 0);

const kunciBulan = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
const pendapatanBulanIni = lunas.filter((o) => tanggalBayar(o).startsWith(kunciBulan)).reduce((n, o) => n + nilaiPesanan(o), 0);

/* each count appears once, as a card that opens the matching page or list;
   low stock uses the same limit as the menu badge: 3 units or fewer (incl. sold out) */
isi("stats", [
  ["trending-up", "Pendapatan bulan ini", rp(pendapatanBulanIni), "keuangan.html", true],
  ["clipboard-check", "Menunggu konfirmasi", nTunggu(), "pesanan.html?status=Menunggu"],
  ["clock", "Belum dibayar", belum.length, "#belum"],
  ["triangle-alert", "Stok menipis/habis", db.produk.filter((p) => p.stok <= 3).length, "produk.html"],
  ["user-round", "Pengguna aktif", db.pengguna.filter((u) => u.status === "aktif").length, "pengguna.html"]
].map(([ikon, label, nilai, href, kecil]) =>
  `<a href="${href}"><span class="ikon" data-lucide="${ikon}"></span><b${kecil ? ' class="kecil"' : ""}>${nilai}</b><span>${label}</span></a>`).join(""));

/* rak tersibuk satu bulan */
function rakSibuk(b) {
  const hitung = {};
  berjalan.filter((o) => o.tanggal.startsWith(b)).forEach((o) => {
    o.items.forEach((i) => {
      const r = produkById(i.produk).rak;
      if (r) hitung[r] = (hitung[r] || 0) + i.jumlah;
    });
  });
  return Object.entries(hitung).sort((a, b) => b[1] - a[1])[0]?.[0] || "-";
}

const bulan = {};
berjalan.forEach((o) => {
  const b = o.tanggal.slice(0, 7);
  bulan[b] = bulan[b] || { nilai: 0, lunas: 0, belum: 0, unit: 0, pesanan: 0 };
  const v = nilaiPesanan(o);
  bulan[b].nilai += v;
  bulan[b][o.lunas ? "lunas" : "belum"] += v;
  bulan[b].unit += jumlahItem(o);
  bulan[b].pesanan += 1;
});

const nmBulan = "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember".split(" ");

/* 6 bulan terakhir selalu lengkap (bulan kosong = 0) — grafik & laporan satuan sumber */
const rekap = [...Array(6)].map((_, i) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 5 + i);
  const kunci = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  return { kunci, label: nmBulan[d.getMonth()], ...(bulan[kunci] || { nilai: 0, lunas: 0, belum: 0, unit: 0, pesanan: 0 }) };
});
const puncak = Math.max(1, ...rekap.map((v) => v.nilai));

/* ---------- grafik batang (komponen sama dengan halaman Keuangan) ----------
   biru = sudah dibayar, kuning = belum dibayar */
(function gambarGrafik() {
  const maks = Math.max(1, ...rekap.map((v) => v.lunas + v.belum));
  isi("grafik", rekap.map((v) => `<div class="kolom">
    <div class="batang" title="${v.label}: ${rp(v.nilai)} (${rp(v.lunas)} dibayar, ${rp(v.belum)} belum)">
      <i class="p" style="height:${Math.max(2, Math.round((v.lunas / maks) * 100))}%"></i>
      <i class="b" style="height:${Math.max(2, Math.round((v.belum / maks) * 100))}%"></i>
    </div><label>${v.label.slice(0, 3)}</label></div>`).join(""));

  const lunas = rekap.reduce((n, v) => n + v.lunas, 0);
  isi("total", `${berjalan.length} pesanan · ${rp(pendapatan)} sudah dibayar · ${rp(nilaiSemua - pendapatan)} belum`);
})();

/* laporan: hanya bulan yang benar-benar ada pesanan, terbaru dulu */
isi("lapor", (() => {
  const ada = [...rekap].reverse().filter((v) => v.pesanan > 0);
  return ada.length ? ada.map((v) => `<div class="lapor">
  <div>
    <b>${v.label} ${v.kunci.slice(0, 4)}</b>
    <span>${v.pesanan} pesanan · ${v.unit} unit · rak sibuk ${esc(rakSibuk(v.kunci))}</span>
    <div class="bar"><i style="width:${Math.round((v.nilai / puncak) * 100)}%"></i></div>
  </div>
  <em>${rp(v.nilai)}</em>
</div>`).join("") : pesanKosong("receipt", "Belum ada pesanan bulan ini.");
})());

const terjual = {};
berjalan.forEach((o) => o.items.forEach((i) => (terjual[i.produk] = (terjual[i.produk] || 0) + i.jumlah)));

isi("laris", Object.entries(terjual).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, unit]) => {
  const p = produkById(+id);
  return `<div class="row">
    <div class="thumb">${fotoHTML(p)}</div>
    <div><b>${esc(p.nama || "-")}</b><span>${esc(kat(p))} · rak ${esc(p.rak || "-")} · ${rp(hargaJual(p) * unit)}</span></div>
    <em class="proc">${unit} unit</em>
  </div>`;
}).join("") || pesanKosong("wallet", "Belum ada penjualan."));

isi("belum", belum.length ? [...belum].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).map((o) => {
  const p = produkById(o.items[0].produk);
  return `<a class="row" href="pesanan.html">
    <div class="thumb">${fotoHTML(p)}</div>
    <div><b>${esc(p.nama || "-")}${o.items.length > 1 ? ` + ${o.items.length - 1} produk` : ""}</b><span>${kodePesanan(o)} · ${tglID(o.tanggal)} · ${esc(o.pembeli || "-")} · ${esc(o.bayar)}</span></div>
    <em class="wait">${rp(nilaiPesanan(o))}</em>
  </a>`;
}).join("") : pesanKosong("clock", "Semua pesanan sudah dibayar."));
