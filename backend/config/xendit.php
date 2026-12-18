<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Xendit Configuration
    |--------------------------------------------------------------------------
    |
    | Konfigurasi dibaca lewat config(), bukan env() langsung di kode aplikasi.
    | Secret key tidak boleh keluar dari backend.
    |
    */

    'secret_key' => env('XENDIT_SECRET_KEY', ''),

    'callback_token' => env('XENDIT_CALLBACK_TOKEN', ''),

    'base_url' => env('XENDIT_BASE_URL', 'https://api.xendit.co') ?: 'https://api.xendit.co',

    // URL dasar frontend untuk pengalihan setelah pembayaran Xendit
    'frontend_url' => env('FRONTEND_URL', env('APP_URL', 'http://localhost:5173')),

    // Masa berlaku invoice DP (menit). Bisa dikonfigurasi.
    'invoice_expiry_minutes' => (int) env('XENDIT_INVOICE_EXPIRY_MINUTES', 60),

    // Nominal minimum DP yang diterima Xendit (Rupiah)
    'minimum_dp_amount' => (int) env('XENDIT_MINIMUM_DP_AMOUNT', 10000),

    // Total layanan minimum agar opsi DP tersedia (Rupiah)
    'minimum_order_total_for_dp' => (int) env('XENDIT_MINIMUM_ORDER_TOTAL_FOR_DP', 50000),

    // Batas waktu koneksi & respons HTTP ke Xendit (detik)
    'connect_timeout_seconds' => (int) env('XENDIT_CONNECT_TIMEOUT_SECONDS', 10),
    'timeout_seconds' => (int) env('XENDIT_TIMEOUT_SECONDS', 30),
];
