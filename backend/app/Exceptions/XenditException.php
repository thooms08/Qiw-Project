<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * Pengecualian terklasifikasi untuk panggilan API Xendit.
 *
 * Menyimpan kategori kesalahan dan status HTTP agar controller dapat
 * mengembalikan pesan yang aman dan akurat ke pengguna tanpa membocorkan detail sensitif.
 */
class XenditException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly string $category,
        public readonly int $httpStatus = 502,
    ) {
        parent::__construct($message);
    }
}
