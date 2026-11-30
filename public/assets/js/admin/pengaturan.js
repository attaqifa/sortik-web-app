/* Pengaturan toko — profil toko satu form; kategori dikelola di halaman Kelola Barang.
   Semua perubahan disimpan ke server (PUT /toko); db.toko diganti dengan jawaban server. */

const t = db.toko;
el("t-nama").value = t.nama;
el("t-alamat").value = t.alamat;
el("t-jam").value = t.jam;
el("t-wa").value = t.wa;
el("t-ongkir").value = t.ongkir;
el("t-rek").value = t.rekening.map((r) => `${r.bank} | ${r.nomor} | ${r.atasNama}`).join("\n");

/* kirim seluruh profil toko; ubah = bagian yang mau diganti. Mengembalikan true bila berhasil. */
async function kirimToko(ubah = {}) {
  const r = await api.put("/toko", { ...db.toko, ...ubah });
  if (r.error) { notif(r.error); return false; }
  Object.assign(db.toko, r.data);
  return true;
}

/* logo toko: pratinjau + unggah/hapus */
const pratinjauLogo = () => isi("logoPratinjau", t.logo
  ? `<img src="${urlGambar(t.logo)}" alt="Logo toko">`
  : `<span class="ikon" data-lucide="image"></span>Belum ada logo`);
pratinjauLogo();

el("t-logo").onchange = async () => {
  const berkas = el("t-logo").files[0];
  if (!berkas) return;
  try {
    const form = new FormData();
    form.append("berkas", dataUrlKeBlob(await bacaGambar(berkas, 180)), "logo.jpg");
    const u = await api.unggah("/berkas/foto", form);
    if (u.error) return isi("t-info", "⚠ " + esc(u.error));
    if (!await kirimToko({ logo: u.data.url })) return;
    pratinjauLogo();
    gambarSidebar();
    isi("t-info", "✓ Logo tersimpan — tampil di sidebar admin & staff.");
    notif("Logo toko diperbarui.");
  } catch {
    isi("t-info", "⚠ Gagal membaca gambar — coba berkas lain.");
  }
};

el("t-logoHapus").onclick = async () => {
  if (!t.logo) return;
  if (!await kirimToko({ logo: "" })) return;
  el("t-logo").value = "";
  pratinjauLogo();
  gambarSidebar();
  isi("t-info", "Logo dihapus — kembali ke logo SORTIK.");
};

/* static QRIS: kept large enough to scan from a phone screen */
const pratinjauQris = () => isi("qrisPratinjau", t.qris
  ? `<img src="${urlGambar(t.qris)}" alt="QRIS toko">`
  : `<span class="ikon" data-lucide="qr-code"></span>Belum ada QRIS`);
pratinjauQris();

el("t-qris").onchange = async () => {
  const berkas = el("t-qris").files[0];
  if (!berkas) return;
  try {
    const form = new FormData();
    form.append("berkas", dataUrlKeBlob(await bacaGambar(berkas, 1000)), "qris.jpg");
    const u = await api.unggah("/berkas/foto", form);
    if (u.error) return isi("t-info", "⚠ " + esc(u.error));
    if (!await kirimToko({ qris: u.data.url })) return;
    pratinjauQris();
    gambarIkon();
    isi("t-info", "✓ QRIS tersimpan — tampil di checkout pembeli.");
    notif("QRIS toko diperbarui.");
  } catch {
    isi("t-info", "⚠ Gagal membaca gambar — coba berkas lain.");
  }
};

el("t-qrisHapus").onclick = async () => {
  if (!t.qris) return;
  if (!await kirimToko({ qris: "" })) return;
  el("t-qris").value = "";
  pratinjauQris();
  gambarIkon();
  isi("t-info", "QRIS dihapus — checkout hanya menampilkan rekening.");
};

el("t-simpan").onclick = async () => {
  const ok = await kirimToko({
    nama: el("t-nama").value.trim() || t.nama,
    alamat: el("t-alamat").value.trim(),
    jam: el("t-jam").value.trim(),
    wa: el("t-wa").value.replace(/\D/g, ""),
    ongkir: +el("t-ongkir").value || 0,
    rekening: el("t-rek").value.split("\n")
      .map((b) => b.split("|").map((x) => x.trim()))
      .filter(([bank]) => bank)
      .map(([bank, nomor = "", atasNama = ""]) => ({ bank, nomor, atasNama }))
  });
  if (ok) { isi("t-info", "✓ Tersimpan — langsung dipakai halaman checkout pembeli."); gambarQr(); }
};

/* store QR: opens the guest search page of this deployment */
const urlCari = new URL("../user/cari.html", location.href).href;
function gambarQr() {
  isi("qrGambar", qrSvg(urlCari, "Kode QR halaman cari barang"));
  el("qrNama").textContent = db.toko.nama;
  el("qrUrl").textContent = urlCari;
}
gambarQr();

/* print only the QR card (see @media print in app.css) */
el("qrCetak").onclick = () => {
  document.body.classList.add("cetak-qr");
  window.print();
  document.body.classList.remove("cetak-qr");
};

/* PNG for printing elsewhere: draw the SVG onto a canvas, 1000 px wide */
el("qrUnduh").onclick = () => {
  const gambar = new Image();
  gambar.onload = () => {
    const kanvas = document.createElement("canvas");
    kanvas.width = kanvas.height = 1000;
    const k = kanvas.getContext("2d");
    k.imageSmoothingEnabled = false;
    k.drawImage(gambar, 0, 0, 1000, 1000);
    kanvas.toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "qr-toko.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, "image/png");
  };
  gambar.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(qrSvg(urlCari));
};
