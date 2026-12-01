<?php
declare(strict_types=1);

function send_password_reset_email(string $apiKey, string $sender, string $email, string $link): void
{
    $curl = curl_init('https://api.resend.com/emails');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ["Authorization: Bearer {$apiKey}", 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'from' => $sender,
            'to' => [$email],
            'subject' => 'Atur ulang kata sandi SORTIK',
            'text' => "Buka tautan ini untuk mengatur ulang kata sandi akun SORTIK Anda. Tautan berlaku 30 menit dan hanya bisa dipakai sekali.\n\n"
                . $link . "\n\nAbaikan email ini jika Anda tidak meminta reset kata sandi.",
        ], JSON_THROW_ON_ERROR),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT_MS => 2000,
    ]);
    $sent = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    if ($sent === false || $status < 200 || $status >= 300) {
        error_log("[sortik] Password reset email delivery failed (HTTP {$status}).");
    }
}

function request_password_reset(): void
{
    $input = baca_json();
    $email = is_string($input['email'] ?? null) ? trim($input['email']) : '';
    if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new GalatHttp(400, 'Alamat email tidak valid.');
    }

    $origin = rtrim((string) getenv('RESET_APP_URL'), '/');
    $apiKey = (string) getenv('RESEND_API_KEY');
    $sender = (string) getenv('RESET_EMAIL_FROM');
    if (!preg_match('#\Ahttps://[a-z0-9.-]+(?::[0-9]+)?\z#i', $origin)
        && !preg_match('#\Ahttp://(?:localhost|127\.0\.0\.1)(?::[0-9]+)?\z#', $origin)) {
        throw new GalatHttp(503, 'Reset lewat email belum tersedia. Hubungi toko untuk bantuan.');
    }
    if ($apiKey === '' || $sender === '' || !function_exists('curl_init')) {
        throw new GalatHttp(503, 'Reset lewat email belum tersedia. Hubungi toko untuk bantuan.');
    }

    batasi_laju('reset-request|' . ip_klien(), 10, 900,
        'Terlalu banyak permintaan dari jaringan ini. Coba lagi dalam {menit} menit.');
    $started = hrtime(true);
    $token = bin2hex(random_bytes(32));
    $account = db_satu("UPDATE pengguna SET reset_token_hash = ?, reset_expires_at = now() + interval '30 minutes'
                       WHERE lower(email) = lower(?) AND status = 'aktif'
                         AND (reset_expires_at IS NULL OR reset_expires_at <= now() + interval '29 minutes')
                       RETURNING email",
        [hash('sha256', $token), $email]);
    if ($account !== null) {
        send_password_reset_email($apiKey, $sender, $account['email'], $origin . '/auth/atur-sandi.html#' . $token);
    }

    // Keep response timing similar when no email is sent.
    $remaining = 2_100_000 - intdiv(hrtime(true) - $started, 1000);
    if ($remaining > 0) {
        usleep($remaining);
    }
    kirim_json(['ok' => true]);
}

function reset_password(): void
{
    $input = baca_json();
    $token = $input['token'] ?? null;
    $password = $input['sandi'] ?? null;
    $invalidLink = 'Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru.';
    if (!is_string($token) || !preg_match('/\A[a-f0-9]{64}\z/', $token)) {
        throw new GalatHttp(400, $invalidLink);
    }
    if (!is_string($password) || strlen($password) < 8 || strlen($password) > 200) {
        throw new GalatHttp(400, 'Kata sandi minimal 8 karakter dan maksimal 200 byte.');
    }
    batasi_laju('reset-submit|' . ip_klien(), 20, 900,
        'Terlalu banyak percobaan dari jaringan ini. Coba lagi dalam {menit} menit.');
    $tokenHash = hash('sha256', $token);
    $validToken = "reset_token_hash = ? AND reset_expires_at > now() AND status = 'aktif'";
    if (db_satu("SELECT id FROM pengguna WHERE {$validToken}", [$tokenHash]) === null) {
        throw new GalatHttp(410, $invalidLink);
    }
    $account = db_satu("UPDATE pengguna SET sandi_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL,
                       password_version = password_version + 1 WHERE {$validToken} RETURNING id",
        [password_hash($password, PASSWORD_ARGON2ID), $tokenHash]);
    if ($account === null) {
        throw new GalatHttp(410, $invalidLink);
    }
    kirim_json(['ok' => true]);
}
