/* Masuk & daftar — lewat API server (sesi = cookie HttpOnly dari server). */

/* buka halaman masuk/daftar selalu mengakhiri sesi sebelumnya */
api.post("/keluar");

/* branding toko dari server (sebelum terisi tetap "SORTIK") */
api.get("/toko").then(({ data }) => {
  const nama = (data && data.nama) || "SORTIK";
  document.querySelectorAll(".brand").forEach((brand) => {
    const h1 = brand.querySelector("h1");
    if (!h1) return;
    h1.textContent = nama;
    const co = document.createElement("i");
    co.className = "co";
    co.textContent = "with SORTIK";
    h1.append(co);
  });
  /* forgot password: the shop resets it, so point buyers to its WhatsApp */
  const wa = String((data && data.wa) || "").replace(/\D/g, "");
  const lupa = document.getElementById("lupaSandi");
  if (wa && lupa) {
    lupa.href = `https://wa.me/${wa}?text=${encodeURIComponent("Halo, saya lupa kata sandi akun SORTIK.")}`;
    lupa.hidden = false;
  }
});

const TUJUAN = { pembeli: "../user/index.html", staff: "../staff/index.html", admin: "../admin/index.html" };
/* a buyer sent here from the guest catalog returns to that page; only a bare page
   name inside user/ is accepted, so the parameter cannot redirect elsewhere */
const kembali = new URLSearchParams(location.search).get("kembali") || "";
const tujuanPembeli = /^[a-z]+\.html(\?[\w=&%.+-]*)?$/.test(kembali) ? "../user/" + kembali : TUJUAN.pembeli;
if (kembali) document.querySelectorAll('a[href="daftar.html"], a[href="login.html"]').forEach((a) => { a.search = "?kembali=" + encodeURIComponent(kembali); });
/* "browse without an account" goes back to the page the guest came from */
const lihatDulu = document.getElementById("lihatDulu");
if (lihatDulu) lihatDulu.href = tujuanPembeli;

/* pesan galat inline di bawah form */
const galat = (teks) => {
  const x = document.getElementById("galatMasuk");
  if (!x) return;
  x.textContent = teks;
  x.hidden = false;
  x.scrollIntoView({ block: "nearest" });
};
const sembunyiGalat = () => {
  const x = document.getElementById("galatMasuk");
  if (x) x.hidden = true;
};

document.querySelectorAll("form").forEach((f) => {
  f.onsubmit = async (e) => {
    e.preventDefault();
    sembunyiGalat();
    const data = f.elements;

    /* ---------- daftar: buat akun pembeli baru ----------
       Peran selalu "pembeli" — staf/admin ditetapkan pemilik lewat data awal. */
    if (data.nama) {
      if (data.password.value.length < 8)
        return galat("Kata sandi minimal 8 karakter.");
      const { data: hasil, error } = await api.post("/daftar", {
        nama: data.nama.value.trim(), email: data.email.value.trim(), sandi: data.password.value,
      });
      if (error) return galat(error);
      location.href = tujuanPembeli;
      return;
    }

    /* ---------- masuk: server memeriksa sandi, status akun, dan pembatas percobaan;
       tujuan halaman mengikuti peran akun yang tersimpan di server ---------- */
    const { data: hasil, error } = await api.post("/masuk", {
      email: data.email.value.trim(), sandi: data.password.value,
    });
    if (error) return galat(error);

    location.href = hasil.user.role === "pembeli" ? tujuanPembeli : TUJUAN[hasil.user.role] || TUJUAN.pembeli;
  };
});

/* ikon Lucide di panel & tombol */
if (window.lucide) lucide.createIcons();

/* kolom sandi: lihat/sembunyi + catatan Caps Lock */
document.querySelectorAll(".sandi").forEach((kotak) => {
  const input = kotak.querySelector("input");
  kotak.querySelector(".lihat").onclick = () => {
    const terlihat = kotak.classList.toggle("terlihat");
    input.type = terlihat ? "text" : "password";
  };

  const tanda = document.createElement("span");
  tanda.className = "kaps";
  tanda.textContent = "Caps Lock menyala";
  tanda.hidden = true;
  kotak.appendChild(tanda);
  const cek = (e) => (tanda.hidden = !(e.getModifierState && e.getModifierState("CapsLock")));
  input.addEventListener("keydown", cek);
  input.addEventListener("keyup", cek);
  input.addEventListener("blur", () => (tanda.hidden = true));
});
