/* SORTIK — util & komponen tampilan bersama. */

/* ---------- util singkat ---------- */
const el = (id) => document.getElementById(id);

/* isi(): isi HTML + gambar ikon yang baru */
const isi = (id, html) => {
  const x = el(id);
  if (!x) return;
  x.innerHTML = html;
  gambarIkon();
};
const rp = (n) => "Rp\u00a0" + (+n || 0).toLocaleString("id-ID");
const kat = (p) => (db.kategori.find((k) => k.id === p.kategori) || {}).nama || p.kategori || "-";
/* ikon kategori Lucide; emoji jadi cadangan */
const ikonKategori = (k) => (k && k.lucide)
  ? `<span class="ikon" data-lucide="${esc(k.lucide)}"></span>`
  : `<span class="emoji">${esc((k && k.ikon) || "📦")}</span>`;

/* ubah <span data-lucide> jadi ikon; aman dipanggil kapan pun */
function gambarIkon() {
  if (!window.lucide) return;
  window.lucide.createIcons();
  /* hapus penanda agar tidak diproses ulang */
  document.querySelectorAll("svg[data-lucide]").forEach((s) => s.removeAttribute("data-lucide"));
}
/* ---------- lantai & rak ---------- */
/* denah kini bisa beberapa lantai: db.rak.lantai = [{ nama, lebar, tinggi,
   pintu: { sisi, pos }, daftar: [rak] }]; db.rak.aktif = lantai yang tampil */
const lantaiIni = () => db.rak.lantai[Math.min(db.rak.aktif || 0, db.rak.lantai.length - 1)]
  || { nama: "Lantai 1", lebar: 24, tinggi: 18, pintu: { sisi: "bawah", pos: 7 }, daftar: [] };
const daftarRak = () => lantaiIni().daftar || [];
/* semua kode rak dari seluruh lantai (kode unik antar lantai) */
const semuaRak = () => db.rak.lantai.flatMap((l) => (l.daftar || []).map((r) => r.kode)).sort();
/* label rak + lantainya, mis. "A1 · Lantai 2"; disingkat bila cuma satu lantai */
const labelRak = (kode) => {
  const i = lantaiDari(kode);
  return i >= 0 && db.rak.lantai.length > 1 ? `${kode} · ${db.rak.lantai[i].nama}` : String(kode);
};
/* nomor lantai tempat rak berkode itu (−1 bila tidak ketemu) */
const lantaiDari = (kode) => db.rak.lantai.findIndex((l) => (l.daftar || []).some((r) => r.kode === kode));

/* where a shelf sits as seen from the entrance, in words: "di bagian belakang, sebelah kiri".
   Depth is split in thirds of the floor; "lurus" when within 15% of the door's centre line. */
function petunjukRak(kode) {
  const L = db.rak.lantai[lantaiDari(kode)];
  const r = L && L.daftar.find((x) => x.kode === kode);
  if (!r) return "";
  const W = Math.max(8, +L.lebar || 24), H = Math.max(6, +L.tinggi || 18);
  const { sisi, pos } = gayaPintu(L, 1);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, pintu = pos + 1.5;
  /* [depth 0..1 away from the door, sideways offset (+ = right), wall length] */
  const [dalam, samping, panjang] = sisi === "atas" ? [cy / H, pintu - cx, W]
    : sisi === "kiri" ? [cx / W, cy - pintu, H]
      : sisi === "kanan" ? [(W - cx) / W, pintu - cy, H]
        : [(H - cy) / H, cx - pintu, W];
  const lurus = Math.abs(samping) < panjang * 0.15;
  if (dalam < 1 / 3 && lurus) return "tepat di depan pintu";
  const jauh = dalam < 1 / 3 ? "dekat pintu" : dalam < 2 / 3 ? "di tengah toko" : "di bagian belakang";
  return `${jauh}, ${lurus ? "lurus dari pintu" : samping < 0 ? "sebelah kiri" : "sebelah kanan"}`;
}

/* loloskan HTML: nama lantai/kode rak ketikan pengguna jadi aman */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* Hanya tautan gambar dan berkas unggahan dari server (/api/berkas/) yang boleh masuk atribut gambar. */
const urlGambar = (value) => {
  const url = String(value || "").trim();
  /* data:image hanya pratinjau foto yang baru dipilih (belum diunggah) */
  return /^(https?:\/\/|\/api\/berkas\/|data:image\/(png|jpeg|webp);base64,)/i.test(url) ? esc(url) : "";
};

/* masukkan ke keranjang (di server). Pengunjung diarahkan masuk dulu. Mengembalikan true bila berhasil. */
async function masukKeranjang(id, n = 1) {
  const r = await keranjangTambah(id, n);
  if (r.masuk) { notif("Masuk dulu untuk berbelanja."); setTimeout(() => { location.href = keMasuk(); }, 900); return false; }
  if (r.error) { notif(r.error); return false; }
  gambarSidebar();
  return true;
}

const bln = "Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des".split(" ");
const tglID = (s) => { const [y, m, d] = String(s).split("-"); return `${d} ${bln[m - 1]} ${y}`; };
/* label tanggal hari ini untuk kepala beranda, mis. "Senin · 16 Nov 2026" */
const labelHariIni = () => {
  const t = new Date();
  return `${"Minggu Senin Selasa Rabu Kamis Jumat Sabtu".split(" ")[t.getDay()]} · ${t.getDate()} ${bln[t.getMonth()]} ${t.getFullYear()}`;
};

/* kelas warna status pesanan: Menunggu → wait, dst. */
const STATUS = { Menunggu: "wait", Diproses: "proc", Siap: "ok", Selesai: "done", Dibatalkan: "batal" };
/* ikon Lucide per status — penanda visual di daftar & chip */
const IKON_STATUS = { Menunggu: "clock", Diproses: "loader", Siap: "package-check", Selesai: "circle-check", Dibatalkan: "circle-x" };
const ikonStatus = (s) => `<span class="ikon" data-lucide="${IKON_STATUS[s] || "circle"}"></span>`;
const tagStatus = (s) => `<em class="${STATUS[s] || ""}">${ikonStatus(s)}${esc(s)}</em>`;
const tagBayar = (o) => (o.lunas
  ? `<span class="tag lunas">Lunas${o.staff ? " · " + esc(o.staff) : ""}</span>`
  : `<span class="tag belum">Belum dibayar</span>`);

/* papan kosong; tombol = [href, label] */
const pesanKosong = (ikon, teks, tombol) =>
  `<p class="kosong"><span class="ikon" data-lucide="${ikon}"></span>${teks}${tombol ? `<a class="btn" href="${tombol[0]}">${tombol[1]}</a>` : ""}</p>`;

/* ---------- foto produk ---------- */
/* foto yang gagal dimuat dibuang agar ikon cadangan terlihat (pengganti onerror inline) */
document.addEventListener("error", (e) => {
  if (e.target && e.target.hasAttribute && e.target.hasAttribute("data-cadangan")) e.target.remove();
}, true);

/* foto produk: utama dulu, lalu detail; bisa tautan atau unggahan */
const galeriProduk = (p) => [p && p.foto, ...((p && p.galeri) || [])].filter(Boolean);

/* ikon cadangan saat foto kosong/gagal */
const ikonCadangan = (p) => {
  const k = db.kategori.find((x) => x.id === (p && p.kategori));
  return `<span class="ikon foto-cadangan" data-lucide="${esc((k && k.lucide) || "package")}"></span>`;
};

/* ikon cadangan di belakang gambar — tampil bila onerror */
const fotoHTML = (p) => {
  const utama = galeriProduk(p)[0];
  const alt = esc((p && p.nama) || "Foto produk");
  if (!utama) return ikonCadangan(p);
  return `${ikonCadangan(p)}<img src="${urlGambar(utama)}" alt="${alt}" loading="lazy" data-cadangan>`;
};

/* tag lokasi rak bermotif petak denah — kartu produk, keranjang, detail & antrean pesanan.
   <mark>, bukan <span>: aturan ".row span" dkk. tidak ikut menimpa gayanya */
const tagRak = (kode) => `<mark class="rakmini" title="Lokasi di denah toko"><i aria-hidden="true"></i>Rak ${esc(labelRak(kode))}</mark>`;

const kartu = (p) => `<div class="kartu"><a class="pcard${p.stok ? "" : " habis"}" href="produk.html?id=${p.id}">
  <div class="pimg">${jmlTerjual(p.id) ? `<span class="ptanda laris">Terlaris</span>` : ""}${p.diskon ? `<span class="ptanda diskon">−${p.diskon}%</span>` : ""}${fotoHTML(p)}</div>
  <div class="pbody">
    <span class="pcat">${esc(kat(p))}</span>
    <h3>${esc(p.nama)}</h3>
    <b>${rp(hargaJual(p))}${p.diskon ? `<s class="hargalama">${rp(p.harga)}</s>` : ""}</b>
    <span class="pstok${p.stok ? "" : " habis"}">${p.stok ? `Stok ${p.stok}${p.rak ? tagRak(p.rak) : ""}` : "Stok habis"}</span>
  </div>
</a>${p.stok ? `<button class="kartu-beli" type="button" data-beli="${p.id}" aria-label="Tambah ${esc(p.nama)} ke keranjang" title="Tambah ke keranjang"><span class="ikon" data-lucide="shopping-cart"></span></button>` : ""}</div>`;

/* tombol cepat "+ keranjang" di kartu — delegasi global agar berlaku di
   semua halaman yang memakai kartu (beranda, cari, produk serupa) */
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-beli]");
  if (!b) return;
  e.preventDefault();
  b.disabled = true;
  masukKeranjang(+b.dataset.beli).then((ok) => { if (ok) notif("Ditambahkan ke keranjang"); }).finally(() => { b.disabled = false; });
});

/* ---------- notifikasi ---------- */
/* satu elemen dipakai ulang */
function notif(teks, aksi) {
  let t = el("notif");
  if (!t) {
    t = document.createElement("div");
    t.id = "notif";
    /* bisa ditutup dengan klik */
    t.onclick = () => { clearTimeout(notif.waktu); t.classList.remove("tampil"); };
    document.body.appendChild(t);
  }
  /* aksi opsional: { href, label } — tautan di dalam notif, mis. ke keranjang */
  t.innerHTML = esc(String(teks)) + (aksi ? ` <a href="${aksi.href}">${esc(aksi.label)}</a>` : "");
  t.classList.add("tampil");
  clearTimeout(notif.waktu);
  notif.waktu = setTimeout(() => t.classList.remove("tampil"), 2600);
}

/* ---------- dialog konfirmasi (pengganti confirm) ---------- */
/* dipakai: if (!await konfirmasi(...)) return; */
function konfirmasi(judul, teks, labelYa = "Ya, Hapus") {
  return new Promise((jawab) => {
    const sebelumnya = document.activeElement;
    const kotak = document.createElement("div");
    kotak.className = "konfirmasi";
    kotak.innerHTML = `<div class="kotak" role="dialog" aria-modal="true" aria-labelledby="konfirmasi-judul" aria-describedby="konfirmasi-teks">
    <h3 id="konfirmasi-judul">${esc(judul)}</h3><p id="konfirmasi-teks">${esc(teks)}</p>
    <div class="btns">
      <button class="primary garis" type="button" data-tidak>Batal</button>
      <button class="primary bahaya" type="button" data-ya>${esc(labelYa)}</button>
    </div></div>`;
    const tutup = (ok) => {
      kotak.remove();
      document.removeEventListener("keydown", tombol);
      if (sebelumnya && sebelumnya.isConnected && sebelumnya.focus) sebelumnya.focus();
      jawab(ok);
    };
    /* Esc menutup; Tab berputar di antara tombol dialog */
    const tombol = (e) => {
      if (e.key === "Escape") return tutup(false);
      if (e.key !== "Tab") return;
      const daftar = [...kotak.querySelectorAll("button")];
      if (!daftar.length) return;
      const i = daftar.indexOf(document.activeElement);
      const tujuan = e.shiftKey ? daftar[(i <= 0 ? daftar.length : i) - 1] : daftar[(i + 1) % daftar.length];
      e.preventDefault();
      tujuan.focus();
    };
    kotak.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) tutup(b.dataset.ya != null);
      else if (e.target === kotak) tutup(false);
    });
    document.addEventListener("keydown", tombol);
    document.body.append(kotak);
    /* fokus awal di "Batal" agar Enter tidak langsung menghapus */
    kotak.querySelector("[data-tidak]").focus();
  });
}

/* ---------- baca & lihat gambar ---------- */
/* data URL → Blob (tanpa fetch, karena CSP connect-src hanya 'self') */
function dataUrlKeBlob(url) {
  const [kepala, isi] = url.split(",");
  const bin = atob(isi), b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return new Blob([b], { type: kepala.match(/:(.*?);/)[1] });
}
/* berkas gambar → data URL JPEG yang diperkecil; dipakai untuk pratinjau dan sebelum diunggah ke server */
function bacaGambar(berkas, maks = 800) {
  return new Promise((selesai, gagal) => {
    if (!berkas || !berkas.type.startsWith("image/")) return gagal(new Error("Bukan gambar"));
    const pembaca = new FileReader();
    pembaca.onerror = () => gagal(new Error("Gagal membaca berkas"));
    pembaca.onload = () => {
      const gambar = new Image();
      gambar.onerror = () => gagal(new Error("Gambar tidak valid"));
      gambar.onload = () => {
        const skala = Math.min(1, maks / Math.max(gambar.width, gambar.height));
        const kanvas = document.createElement("canvas");
        kanvas.width = Math.max(1, Math.round(gambar.width * skala));
        kanvas.height = Math.max(1, Math.round(gambar.height * skala));
        const konteks = kanvas.getContext("2d");
        konteks.fillStyle = "#fff";
        konteks.fillRect(0, 0, kanvas.width, kanvas.height);
        konteks.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
        selesai(kanvas.toDataURL("image/jpeg", 0.82));
      };
      gambar.src = pembaca.result;
    };
    pembaca.readAsDataURL(berkas);
  });
}

/* pratinjau gambar layar penuh */
function lihatGambar(sumber, judul = "Bukti transfer") {
  let kotak = el("lightbox");
  if (!kotak) {
    kotak = document.createElement("div");
    kotak.id = "lightbox";
    kotak.className = "lightbox";
    kotak.hidden = true;
    kotak.innerHTML = `<figure>
  <figcaption><b></b><button type="button" aria-label="Tutup">✕</button></figcaption>
  <img alt="">
</figure>`;
    kotak.addEventListener("click", (e) => {
      if (e.target === kotak || e.target.closest("button")) kotak.hidden = true;
    });
    document.body.appendChild(kotak);
  }
  kotak.querySelector("figcaption b").textContent = judul;
  const gambar = kotak.querySelector("img");
  gambar.src = sumber;
  gambar.alt = judul;
  kotak.hidden = false;
}

/* ---------- widget daftar ---------- */
/* denah toko: kotak grid jadi alas, tiap rak digambar sesuai posisi & ukurannya.
   jumlah = { kode: n } untuk rak yang berisi barang; aktif = kode rak tersorot;
   piksel = ukuran satu kotak grid (kecilkan untuk denah mini);
   sunting = true menambahkan titik ubah ukuran (dipakai halaman Tata Rak). */
function denahToko(wadah, jumlah = {}, { klik = true, aktif = "", aktifArea = "", piksel = db.rak.grid, sunting = false, tab = false } = {}) {
  const g = Math.max(8, Math.round(+piksel || db.rak.grid));
  const L = lantaiIni();
  const daftar = L.daftar || [];
  /* papan = luas lantai (lebar×tinggi kotak grid), bukan lagi ujung rak terjauh */
  const lebar = Math.max(8, +L.lebar || 24) * g;
  const tinggi = Math.max(6, +L.tinggi || 18) * g;
  const sel = klik ? "button" : "span";
  /* pintu masuk: garis tebal di tepi lantai sesuai sisi & posisinya */
  const { gaya, sisi } = gayaPintu(L, g);
  const pintu = `<span class="ppintu${sunting ? " bisa" : ""}" data-pintu style="${gaya}"
    title="Pintu masuk sisi ${sisi}${sunting ? " — tarik untuk memindah" : ""}"></span>`;
  /* tab pilih lantai untuk halaman lihat (beranda & cari) */
  const tabs = tab && db.rak.lantai.length > 1
    ? `<div class="pilihlantai">${db.rak.lantai.map((l, i) =>
      `<button type="button" data-lantai="${i}" class="${i === db.rak.aktif ? "on" : ""}">${esc(l.nama)}</button>`).join("")}</div>`
    : "";
  /* jumlah boleh angka (model lama) atau { n, kategori } — kategori menentukan warna rak */
  const infoRak = (kode) => {
    const v = jumlah[kode];
    return typeof v === "object" && v ? { n: v.n || 0, kategori: v.kategori || "" } : { n: +v || 0, kategori: "" };
  };
  isi(wadah, `${tabs}<div class="papan${sunting ? " sunting" : ""}" style="width:${lebar}px;height:${tinggi}px;--g:${g}px">
    ${pintu}${(L.area || []).map((a) => `
    <${sel} class="parea${a.id === aktifArea ? " on" : ""}" data-area="${a.id}"
      style="left:${a.x * g}px;top:${a.y * g}px;width:${a.w * g}px;height:${a.h * g}px"
      title="Blok ${esc(a.nama) || "(tanpa nama)"} — rak tidak boleh di sini"${klik ? ' type="button"' : ""}>
      ${a.nama ? `<b>${esc(a.nama)}</b>` : ""}${sunting ? `<span class="ukur" data-ukur="${a.id}" title="Tarik untuk mengubah ukuran"></span>` : ""}</${sel}>`).join("")}${daftar.map((r) => {
    const { n, kategori } = infoRak(r.kode);
    const iKat = kategori ? db.kategori.findIndex((k) => k.id === kategori) : -1;
    const warna = n && iKat >= 0 ? " kat" + (iKat % 8) : "";
    const label = n ? `${n} unit` : "kosong";
    return `<${sel} class="prak${n ? " ada" : ""}${warna}${r.kode === aktif ? " on" : ""}" data-rak="${esc(r.kode)}"
      style="left:${r.x * g}px;top:${r.y * g}px;width:${r.w * g}px;height:${r.h * g}px"
      title="Rak ${esc(r.kode)} — ${label}"${klik ? ' type="button"' : ""}>
      <b>${esc(r.kode)}</b><i>${label}</i>${sunting ? `<span class="ukur" data-ukur="${esc(r.kode)}" title="Tarik untuk mengubah ukuran"></span>` : ""}</${sel}>`;
  }).join("")}${sunting ? `<span class="ukur-lantai" title="Tarik untuk memperluas / mempersempit lantai"></span>` : ""}</div>`);
  /* klik tab = pindah lantai lalu gambar ulang denah ini */
  if (tabs) el(wadah).querySelector(".pilihlantai").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-lantai]");
    if (!b || +b.dataset.lantai === db.rak.aktif) return;
    db.rak.aktif = +b.dataset.lantai;   /* pindah tampilan lantai — bukan perubahan data */
    denahToko(wadah, jumlah, { klik, aktif, piksel, sunting, tab });
  });
}

/* gaya (style) elemen pintu masuk: dipakai denahToko & editor saat pintu digeser */
function gayaPintu(L, g) {
  const pt = L.pintu || { sisi: "bawah", pos: 2 };
  const sisi = ["atas", "bawah", "kiri", "kanan"].includes(pt.sisi) ? pt.sisi : "bawah";
  const maks = Math.max(0, (sisi === "kiri" || sisi === "kanan" ? +L.tinggi || 18 : +L.lebar || 24) - 3);
  const pos = Math.max(0, Math.min(+pt.pos || 0, maks));
  const t = g * 0.55; /* tebal garis pintu */
  const p = 3 * g;    /* panjang pintu = 3 kotak */
  const lebar = Math.max(8, +L.lebar || 24) * g;
  const tinggi = Math.max(6, +L.tinggi || 18) * g;
  const gaya = sisi === "bawah" ? `left:${pos * g}px;top:${tinggi - t}px;width:${p}px;height:${t}px`
    : sisi === "atas" ? `left:${pos * g}px;top:0;width:${p}px;height:${t}px`
      : sisi === "kiri" ? `left:0;top:${pos * g}px;width:${t}px;height:${p}px`
        : `left:${lebar - t}px;top:${pos * g}px;width:${t}px;height:${p}px`;
  return { gaya, sisi, pos };
}

/* chip filter — opsi = [[nilai, label]]; awal = nilai terpilih.
   label dipasang sebagai HTML: pemanggil wajib esc() untuk teks dari data pengguna. */
function chipSaring(wadah, opsi, terapkan, awal = "") {
  let pilih = awal;
  isi(wadah, opsi.map(([nilai, label]) => `<button type="button" data-nilai="${esc(nilai)}">${label}</button>`).join(""));
  const tandai = () => el(wadah).querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.nilai === pilih));
  el(wadah).addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    pilih = pilih === b.dataset.nilai ? "" : b.dataset.nilai;
    tandai();
    terapkan(pilih);
  });
  tandai();
}
