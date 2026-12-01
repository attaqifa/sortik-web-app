<?php
declare(strict_types=1);

/* Sesi, login, dan pemeriksaan peran. */

const BATAS_GAGAL = 5;     // kegagalan berturut-turut sebelum dikunci
const JEDA_GAGAL_DETIK = 60;

const UMUR_SESI_DETIK = 12 * 3600;

/* Sesi disimpan di tabel `sesi` (PostgreSQL), bukan berkas di disk, agar login tidak hilang
   saat server di-restart atau di-redeploy. */
final class PenyimpanSesiDb implements SessionHandlerInterface, SessionUpdateTimestampHandlerInterface
{
    public function open(string $path, string $name): bool
    {
        return true;
    }

    public function close(): bool
    {
        return true;
    }

    public function read(string $id): string|false
    {
        $b = db_satu('SELECT data FROM sesi WHERE id = ? AND diperbarui > now() - make_interval(secs => ?)',
            [$id, UMUR_SESI_DETIK]);
        return $b['data'] ?? '';
    }

    public function write(string $id, string $data): bool
    {
        if ($data === '') { // pengunjung tanpa login: jangan menyimpan baris kosong
            return $this->destroy($id);
        }
        db_semua('INSERT INTO sesi (id, data, diperbarui) VALUES (?, ?, now())
                  ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, diperbarui = now() RETURNING id', [$id, $data]);
        return true;
    }

    public function destroy(string $id): bool
    {
        db_semua('DELETE FROM sesi WHERE id = ? RETURNING id', [$id]);
        return true;
    }

    public function gc(int $maxLifetime): int|false
    {
        return count(db_semua('DELETE FROM sesi WHERE diperbarui < now() - make_interval(secs => ?) RETURNING id',
            [UMUR_SESI_DETIK]));
    }

    public function validateId(string $id): bool
    {
        return db_satu('SELECT 1 FROM sesi WHERE id = ? AND diperbarui > now() - make_interval(secs => ?)',
            [$id, UMUR_SESI_DETIK]) !== null;
    }

    public function updateTimestamp(string $id, string $data): bool
    {
        return $this->write($id, $data);
    }
}

function mulai_sesi(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_set_save_handler(new PenyimpanSesiDb(), true);
    ini_set('session.gc_probability', '1');
    ini_set('session.gc_divisor', '100');
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'; // di balik Nginx
    session_name('sortik');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $https,      // di VPS (HTTPS) otomatis aktif; di localhost HTTP tetap bisa
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    ini_set('session.use_strict_mode', '1');
    session_start();
}

/* tolak permintaan pengubah data yang berasal dari situs lain */
function periksa_origin(): void
{
    if (in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD', 'OPTIONS'], true)) {
        return;
    }
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && parse_url($origin, PHP_URL_HOST) . ':' . (parse_url($origin, PHP_URL_PORT) ?? '')
        !== explode(':', $_SERVER['HTTP_HOST'] ?? '')[0] . ':' . (explode(':', $_SERVER['HTTP_HOST'] ?? '')[1] ?? '')) {
        throw new GalatHttp(403, 'Asal permintaan tidak diizinkan.');
    }
}

function pengguna_publik(array $u): array
{
    return [
        'id' => (int) $u['id'],
        'nama' => $u['nama'],
        'email' => $u['email'],
        'role' => $u['role'],
        'telepon' => $u['telepon'],
        'alamat' => $u['alamat'],
        'avatar' => !empty($u['avatar']) ? foto_url($u['avatar']) : '',
    ];
}

/* pengguna dari sesi; dibaca ulang dari database agar akun yang dinonaktifkan langsung tertolak */
function pengguna_saat_ini(): ?array
{
    mulai_sesi();
    $id = $_SESSION['uid'] ?? null;
    if ($id === null) {
        return null;
    }
    $u = db_satu('SELECT id, nama, email, role, status, telepon, alamat, avatar, password_version FROM pengguna WHERE id = ?', [$id]);
    if ($u === null || $u['status'] !== 'aktif'
        || (int) $u['password_version'] !== ($_SESSION['password_version'] ?? 0)) {
        akhiri_sesi();
        return null;
    }
    return $u;
}

function wajib_login(): array
{
    $u = pengguna_saat_ini();
    if ($u === null) {
        throw new GalatHttp(401, 'Silakan masuk dulu.');
    }
    return $u;
}

/* wajib_peran('staff', 'admin') → 403 bila peran sesi tidak termasuk */
function wajib_peran(string ...$boleh): array
{
    $u = wajib_login();
    if (!in_array($u['role'], $boleh, true)) {
        throw new GalatHttp(403, 'Peran Anda tidak boleh melakukan ini.');
    }
    return $u;
}

function akhiri_sesi(): void
{
    mulai_sesi();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'],
            'secure' => $p['secure'], 'httponly' => true, 'samesite' => 'Lax']);
    }
    session_destroy();
}

/* IP asli pengunjung. Di balik reverse proxy (Render, Nginx) REMOTE_ADDR adalah IP proxy,
   jadi semua pengunjung tampak satu IP. PROXY_TEPERCAYA = jumlah proxy di depan aplikasi
   (0 = tanpa proxy, nilai bawaan). Setiap proxy menambahkan IP pengirimnya di UJUNG KANAN
   X-Forwarded-For, sehingga entri ke-N dari kanan adalah yang dicatat proxy terluar kita;
   entri di kirinya bisa dipalsukan klien dan diabaikan. */
function ip_klien(): string
{
    $remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    $hop = (int) (getenv('PROXY_TEPERCAYA') ?: 0);
    if ($hop < 1) {
        return $remote;
    }
    $daftar = array_values(array_filter(array_map('trim', explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''))),
        fn($v) => $v !== ''));
    $ip = $daftar[count($daftar) - $hop] ?? null;
    return $ip !== null && filter_var($ip, FILTER_VALIDATE_IP) ? $ip : $remote;
}

/* pembatas laju umum di tabel login_gagal: paling banyak $maks kejadian per jendela $detik.
   Melempar 429 bila terlewati. */
function batasi_laju(string $kunci, int $maks, int $detik, string $pesan): void
{
    $r = db_satu("INSERT INTO login_gagal (kunci, jumlah, sampai) VALUES (?, 1, now() + make_interval(secs => ?))
                  ON CONFLICT (kunci) DO UPDATE SET
                    jumlah = CASE WHEN login_gagal.sampai IS NULL OR login_gagal.sampai <= now()
                                  THEN 1 ELSE login_gagal.jumlah + 1 END,
                    sampai = CASE WHEN login_gagal.sampai IS NULL OR login_gagal.sampai <= now()
                                  THEN now() + make_interval(secs => ?) ELSE login_gagal.sampai END
                  RETURNING jumlah, GREATEST(0, CEIL(EXTRACT(EPOCH FROM (sampai - now()))))::int AS detik",
        [$kunci, $detik, $detik]);
    if ((int) $r['jumlah'] > $maks) {
        $menit = max(1, (int) ceil($r['detik'] / 60));
        throw new GalatHttp(429, str_replace('{menit}', (string) $menit, $pesan));
    }
}

/* ---------- pembatas percobaan: kunci = email + IP, disimpan di tabel login_gagal ---------- */
function kunci_gagal(string $email): string
{
    return strtolower($email) . '|' . ip_klien();
}

function sisa_jeda(string $kunci): int
{
    $r = db_satu('SELECT GREATEST(0, CEIL(EXTRACT(EPOCH FROM (sampai - now()))))::int AS detik
                  FROM login_gagal WHERE kunci = ? AND sampai IS NOT NULL', [$kunci]);
    return (int) ($r['detik'] ?? 0);
}

function catat_gagal(string $kunci): void
{
    /* hitungan dimulai dari nol bila kunci lama sudah lewat */
    db_satu('INSERT INTO login_gagal (kunci, jumlah, sampai) VALUES (?, 1, NULL)
             ON CONFLICT (kunci) DO UPDATE SET
               jumlah = CASE WHEN login_gagal.sampai IS NOT NULL AND login_gagal.sampai <= now()
                             THEN 1 ELSE login_gagal.jumlah + 1 END,
               sampai = CASE WHEN (CASE WHEN login_gagal.sampai IS NOT NULL AND login_gagal.sampai <= now()
                                        THEN 1 ELSE login_gagal.jumlah + 1 END) >= ' . BATAS_GAGAL . '
                             THEN now() + interval \'' . JEDA_GAGAL_DETIK . ' seconds\' ELSE NULL END
             RETURNING jumlah', [$kunci]);
}

function bersih_gagal(string $kunci): void
{
    db_semua('DELETE FROM login_gagal WHERE kunci = ? RETURNING kunci', [$kunci]);
}

/* ---------- endpoint ---------- */

/* POST /api/masuk  {email, sandi, peran?} */
function masuk(): void
{
    $in = baca_json();
    $email = trim((string) ($in['email'] ?? ''));
    $sandi = (string) ($in['sandi'] ?? '');
    $peran = isset($in['peran']) ? (string) $in['peran'] : null;
    if ($email === '' || $sandi === '') {
        throw new GalatHttp(400, 'Email dan kata sandi wajib diisi.');
    }

    $kunci = kunci_gagal($email);
    $jeda = sisa_jeda($kunci);
    if ($jeda > 0) {
        throw new GalatHttp(429, "Terlalu banyak percobaan salah — coba lagi dalam {$jeda} detik.");
    }

    $u = db_satu('SELECT id, nama, email, sandi_hash, role, status, telepon, alamat, avatar, password_version
                  FROM pengguna WHERE lower(email) = lower(?)', [$email]);
    /* email tak dikenal dan sandi salah dijawab sama, dengan waktu yang mirip */
    $hash = $u['sandi_hash'] ?? password_hash('dummy', PASSWORD_ARGON2ID);
    $cocok = password_verify($sandi, $hash) && $u !== null;
    if (!$cocok) {
        catat_gagal($kunci);
        throw new GalatHttp(401, 'Email atau kata sandi salah.');
    }
    if ($u['status'] !== 'aktif') {
        throw new GalatHttp(403, 'Akun ini nonaktif — hubungi admin toko.');
    }
    if ($peran !== null && $peran !== $u['role']) {
        $nama = ['pembeli' => 'Pembeli', 'staff' => 'Staff Toko', 'admin' => 'Admin Toko'][$u['role']];
        throw new GalatHttp(403, "Email ini terdaftar sebagai {$nama} — pilih peran itu di atas.");
    }

    bersih_gagal($kunci);
    if (password_needs_rehash($u['sandi_hash'], PASSWORD_ARGON2ID)) {
        db_semua('UPDATE pengguna SET sandi_hash = ? WHERE id = ? AND sandi_hash = ? RETURNING id',
            [password_hash($sandi, PASSWORD_ARGON2ID), $u['id'], $u['sandi_hash']]);
    }
    mulai_sesi();
    session_regenerate_id(true);
    $_SESSION['uid'] = (int) $u['id'];
    $_SESSION['password_version'] = (int) $u['password_version'];
    kirim_json(['user' => pengguna_publik($u)]);
}

/* POST /api/daftar  {nama, email, sandi} — selalu peran pembeli */
function daftar(): void
{
    $in = baca_json();
    $nama = trim((string) ($in['nama'] ?? ''));
    $email = trim((string) ($in['email'] ?? ''));
    $sandi = (string) ($in['sandi'] ?? '');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
        throw new GalatHttp(400, 'Alamat email tidak valid.');
    }
    if (strlen($sandi) < 8 || strlen($sandi) > 200) {
        throw new GalatHttp(400, 'Kata sandi minimal 8 karakter.');
    }
    /* cegah satu orang membuat banyak akun untuk menimbun stok lewat pesanan belum dibayar */
    batasi_laju('daftar|' . ip_klien(), max(1, (int) (getenv('BATAS_DAFTAR_PER_JAM') ?: 10)), 3600,
        'Terlalu banyak pendaftaran dari jaringan ini — coba lagi dalam {menit} menit.');
    if (strlen($nama) > 200) { // byte, bukan huruf: cukup untuk membatasi, tanpa ekstensi mbstring
        throw new GalatHttp(400, 'Nama terlalu panjang.');
    }
    if ($nama === '') {
        $nama = explode('@', $email)[0];
    }
    try {
        $u = db_satu("INSERT INTO pengguna (nama, email, sandi_hash, role) VALUES (?, ?, ?, 'pembeli')
                      RETURNING id, nama, email, role, telepon, alamat, avatar",
            [$nama, $email, password_hash($sandi, PASSWORD_ARGON2ID)]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23505') { // email sudah ada (indeks unik)
            throw new GalatHttp(409, 'Email sudah terdaftar — silakan masuk di halaman Masuk.');
        }
        throw $e;
    }
    mulai_sesi();
    session_regenerate_id(true);
    $_SESSION['uid'] = (int) $u['id'];
    kirim_json(['user' => pengguna_publik($u)], 201);
}

/* POST /api/keluar */
function keluar(): void
{
    akhiri_sesi();
    kirim_json(['ok' => true]);
}

/* GET /api/saya */
function saya(): void
{
    kirim_json(['user' => pengguna_publik(wajib_login())]);
}
