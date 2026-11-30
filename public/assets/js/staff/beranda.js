/* Beranda staff — ringkasan operasional toko. */

el("hariIni").textContent = labelHariIni();

const jalan = db.pesanan.filter(aktif);
const belumBayar = jalan.filter((o) => !o.lunas);
/* same low-stock limit as the menu badge and the product filter: 3 units or fewer */
const tipis = db.produk.filter((p) => p.stok <= 3).sort((a, b) => a.stok - b.stok);
const terbaru = (daftar) => [...daftar].sort((a, b) => b.dibuat.localeCompare(a.dibuat)).slice(0, 5);

/* each count appears once, as a card that opens the matching filtered list */
isi("stats", [
  ["clipboard-check", "Menunggu konfirmasi", jalan.filter((o) => o.status === "Menunggu").length, "pesanan.html?status=Menunggu"],
  ["clock", "Belum dibayar", belumBayar.length, "pesanan.html?status=belum"],
  ["triangle-alert", "Stok menipis/habis", tipis.length, "#tipis"]
].map(([ikon, label, nilai, href]) => `<a href="${href}"><span class="ikon" data-lucide="${ikon}"></span><b>${nilai}</b><span>${label}</span></a>`).join(""));

const kartuPesanan = (o) => {
  const p = produkById(o.items[0].produk);
  return `<a class="row" href="pesanan.html">
    <div class="thumb">${fotoHTML(p)}</div>
    <div><b>${esc(p.nama || "-")}${o.items.length > 1 ? ` + ${o.items.length - 1} produk` : ""}</b><span>${kodePesanan(o)} · ${esc(o.pembeli || "-")} · ${esc(o.bayar)}</span>${tagBayar(o)}</div>
    ${tagStatus(o.status)}
  </a>`;
};
isi("tindak", terbaru(jalan).map(kartuPesanan).join("")
  || pesanKosong("clipboard-check", "Semua beres — tidak ada pesanan berjalan."));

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
