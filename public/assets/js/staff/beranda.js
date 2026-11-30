/* Beranda staff — ringkasan operasional toko. */

el("nama").textContent = db.akun.nama.split(" ")[0];
el("hariIni").textContent = labelHariIni();

const jalan = db.pesanan.filter(aktif);
const belumBayar = jalan.filter((o) => !o.lunas);
/* same low-stock limit as the menu badge and the product filter: 3 units or fewer */
const tipis = db.produk.filter((p) => p.stok <= 3).sort((a, b) => a.stok - b.stok);
const terbaru = (daftar) => [...daftar].sort((a, b) => b.dibuat.localeCompare(a.dibuat)).slice(0, 5);

isi("stats", [
  ["receipt", "Pesanan berjalan", jalan.length],
  ["clock", "Belum dibayar", belumBayar.length],
  ["triangle-alert", "Stok menipis/habis", tipis.length]
].map(([ikon, label, nilai]) => `<div><span class="ikon" data-lucide="${ikon}"></span><b>${nilai}</b><span>${label}</span></div>`).join(""));

/* to-do shortcuts, shown only when their count is above zero */
const itemTindakan = [
  ["clipboard-check", "Pesanan menunggu dikonfirmasi", jalan.filter((o) => o.status === "Menunggu").length, "pesanan.html?status=Menunggu"],
  ["credit-card", "Pesanan belum dibayar", belumBayar.length, "pesanan.html?status=belum"],
  ["triangle-alert", "Stok habis — lengkapi di bawah", db.produk.filter((p) => p.stok < 1).length, "#tipis"]
];
const darurat = itemTindakan.filter(([, , n]) => n > 0);
isi("tindakan", darurat.length
  ? darurat.map(([ikon, label, n, href]) =>
    `<a class="tindakanitem" href="${href}"><span class="ikon" data-lucide="${ikon}"></span><b>${n}</b><span>${label}</span><i>›</i></a>`).join("")
  : `<p class="kosong"><span class="ikon" data-lucide="clipboard-check"></span>Semua beres — tidak ada yang perlu ditindak.</p>`);

const kartuPesanan = (o) => {
  const p = produkById(o.items[0].produk);
  return `<a class="row" href="pesanan.html">
    <div class="thumb">${fotoHTML(p)}</div>
    <div><b>${esc(p.nama || "-")}${o.items.length > 1 ? ` + ${o.items.length - 1} produk` : ""}</b><span>${kodePesanan(o)} · ${esc(o.pembeli || "-")} · ${esc(o.bayar)}</span>${tagBayar(o)}</div>
    ${tagStatus(o.status)}
  </a>`;
};
/* latest running orders under the shortcuts; the shortcut card already says "all clear" */
isi("tindak", terbaru(jalan).map(kartuPesanan).join(""));

isi("tipis", tipis.length ? tipis.map((p) => `<a class="row" href="produk.html?id=${p.id}">
  <div class="thumb">${fotoHTML(p)}</div>
  <div><b>${esc(p.nama)}</b><span>${esc(kat(p))} · Rak ${esc(labelRak(p.rak))} · ${rp(p.harga)}</span></div>
  <em class="${p.stok ? "wait" : "done"}">stok ${p.stok}</em>
</a>`).join("") : pesanKosong("package", "Semua stok di atas 3 unit."));

const hitung = {};
db.produk.forEach((p) => {
  /* { n, kategori } → warna rak mengikuti kategori barangnya */
  const h = hitung[p.rak] = hitung[p.rak] || { n: 0, kategori: p.kategori };
  h.n++;
});
isi("rakInfo", `${Object.keys(hitung).length} dari ${semuaRak().length} rak terisi (rak kosong ditandai samar).`);
denahToko("denah", hitung, { klik: false, piksel: 20, tab: true });
