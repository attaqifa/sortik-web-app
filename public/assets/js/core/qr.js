/* Small QR code encoder — byte mode, error correction level M, versions 1–6
   (up to 106 bytes, plenty for a store URL). Follows ISO/IEC 18004; the layout
   and Reed–Solomon steps mirror Project Nayuki's reference implementation.
   qrMatriks(teks) -> boolean[][] (true = dark), qrSvg(teks) -> SVG markup. */
const qrMatriks = (() => {
  /* per version: [data codewords, blocks, EC codewords per block] for level M */
  const TABEL = [null, [16, 1, 10], [28, 1, 16], [44, 1, 26], [64, 2, 18], [86, 2, 24], [108, 4, 16]];

  /* GF(256) multiply, reducing by x^8 + x^4 + x^3 + x^2 + 1 */
  const kali = (x, y) => {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  };
  const pembagi = (derajat) => {
    const r = new Array(derajat).fill(0);
    r[derajat - 1] = 1;
    let akar = 1;
    for (let i = 0; i < derajat; i++) {
      for (let j = 0; j < r.length; j++) {
        r[j] = kali(r[j], akar);
        if (j + 1 < r.length) r[j] ^= r[j + 1];
      }
      akar = kali(akar, 2);
    }
    return r;
  };
  const sisa = (data, bagi) => {
    const r = bagi.map(() => 0);
    for (const b of data) {
      const f = b ^ r.shift();
      r.push(0);
      bagi.forEach((c, i) => { r[i] ^= kali(c, f); });
    }
    return r;
  };

  return (teks) => {
    const bita = Array.from(new TextEncoder().encode(String(teks)));
    const ver = TABEL.findIndex((t) => t && bita.length <= t[0] - 2);
    if (ver < 0) throw new Error("Teks terlalu panjang untuk kode QR.");
    const [jmlData, jmlBlok, jmlEc] = TABEL[ver];
    const n = 17 + 4 * ver;

    /* bit stream: mode 0100, 8-bit length, bytes, terminator, then pad bytes */
    const bit = [];
    const tulis = (nilai, panjang) => { for (let i = panjang - 1; i >= 0; i--) bit.push((nilai >>> i) & 1); };
    tulis(4, 4);
    tulis(bita.length, 8);
    bita.forEach((b) => tulis(b, 8));
    tulis(0, Math.min(4, jmlData * 8 - bit.length));
    tulis(0, (8 - (bit.length % 8)) % 8);
    const kata = [];
    for (let i = 0; i < bit.length; i += 8) kata.push(parseInt(bit.slice(i, i + 8).join(""), 2));
    for (let pad = 0xec; kata.length < jmlData; pad ^= 0xec ^ 0x11) kata.push(pad);

    /* split into equal blocks, add error correction, interleave */
    const panjangBlok = jmlData / jmlBlok;
    const bagi = pembagi(jmlEc);
    const blok = [], ec = [];
    for (let b = 0; b < jmlBlok; b++) {
      const isiBlok = kata.slice(b * panjangBlok, (b + 1) * panjangBlok);
      blok.push(isiBlok);
      ec.push(sisa(isiBlok, bagi));
    }
    const akhir = [];
    for (let i = 0; i < panjangBlok; i++) blok.forEach((x) => akhir.push(x[i]));
    for (let i = 0; i < jmlEc; i++) ec.forEach((x) => akhir.push(x[i]));

    /* function patterns */
    const m = Array.from({ length: n }, () => new Array(n).fill(false));
    const fungsi = Array.from({ length: n }, () => new Array(n).fill(false));
    const pasang = (x, y, gelap) => { m[y][x] = gelap; fungsi[y][x] = true; };
    for (let i = 0; i < n; i++) { pasang(6, i, i % 2 === 0); pasang(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < n && y >= 0 && y < n) pasang(x, y, d !== 2 && d !== 4);
      }
    });
    if (ver >= 2) {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
        pasang(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    const format = (mask) => {
      const data = (0 << 3) | mask; /* level M = 00 */
      let r = data;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((data << 10) | r) ^ 0x5412;
      const ke = (i) => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) pasang(8, i, ke(i));
      pasang(8, 7, ke(6));
      pasang(8, 8, ke(7));
      pasang(7, 8, ke(8));
      for (let i = 9; i < 15; i++) pasang(14 - i, 8, ke(i));
      for (let i = 0; i < 8; i++) pasang(n - 1 - i, 8, ke(i));
      for (let i = 8; i < 15; i++) pasang(8, n - 15 + i, ke(i));
      pasang(8, n - 8, true); /* dark module */
    };
    format(0); /* reserve the format areas before placing data */

    /* data modules in the two-column zigzag, skipping the vertical timing column */
    let i = 0;
    for (let kanan = n - 1; kanan >= 1; kanan -= 2) {
      if (kanan === 6) kanan = 5;
      for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) {
        const x = kanan - j;
        const y = ((kanan + 1) & 2) === 0 ? n - 1 - v : v;
        if (!fungsi[y][x] && i < akhir.length * 8) {
          m[y][x] = ((akhir[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
          i++;
        }
      }
    }

    const RUMUS = [
      (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
      (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
    ];
    const pakaiMask = (k) => {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
        if (!fungsi[y][x] && RUMUS[k](x, y)) m[y][x] = !m[y][x];
    };
    /* penalty rules 1–4: long runs, 2x2 blocks, finder look-alikes, dark balance */
    const POLA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const penalti = () => {
      let p = 0, gelap = 0;
      const baris = (ambil) => {
        for (let a = 0; a < n; a++) {
          let run = 1;
          for (let b = 1; b <= n; b++) {
            if (b < n && ambil(a, b) === ambil(a, b - 1)) run++;
            else { if (run >= 5) p += run - 2; run = 1; }
          }
          for (let b = 0; b + 11 <= n; b++) {
            const cocok = (pola) => pola.every((v, k) => ambil(a, b + k) === (v === 1));
            if (cocok(POLA)) p += 40;
            if (cocok([...POLA].reverse())) p += 40;
          }
        }
      };
      baris((y, x) => m[y][x]);
      baris((x, y) => m[y][x]);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (m[y][x]) gelap++;
        if (x < n - 1 && y < n - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
      }
      return p + Math.max(0, Math.ceil(Math.abs(gelap * 20 - n * n * 10) / (n * n)) - 1) * 10;
    };
    let terbaik = 0, nilaiTerbaik = Infinity;
    for (let k = 0; k < 8; k++) {
      pakaiMask(k);
      format(k);
      const nilai = penalti();
      if (nilai < nilaiTerbaik) { nilaiTerbaik = nilai; terbaik = k; }
      pakaiMask(k); /* XOR again to undo */
    }
    pakaiMask(terbaik);
    format(terbaik);
    return m;
  };
})();

/* SVG with the 4-module quiet zone the standard requires */
function qrSvg(teks, label = "Kode QR") {
  const m = qrMatriks(teks);
  const n = m.length, tepi = 4, s = n + tepi * 2;
  let d = "";
  m.forEach((baris, y) => baris.forEach((gelap, x) => { if (gelap) d += `M${x + tepi},${y + tepi}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges" role="img" aria-label="${label.replace(/[&<>"]/g, "")}"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
