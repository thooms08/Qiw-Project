<?php

namespace App\Support;

/**
 * Menyamarkan nomor telepon Indonesia pada teks pesan chat.
 *
 * Keputusan: nomor disamarkan (bukan ditolak) agar koordinasi tetap bisa
 * berjalan, tetapi mendorong komunikasi tetap di dalam aplikasi dan
 * melindungi nomor pribadi dari pembagian terburu-buru.
 * Pola yang disamarkan: +62, 62, atau 0 diikuti 8xx (8-13 digit).
 */
class PhoneMasker
{
    /** Pola nomor HP Indonesia yang cukup longgar. */
    private const PATTERNS = [
        '/(\+62|62|0)(8\d{7,12})/u',
    ];

    public static function mask(string $text): string
    {
        foreach (self::PATTERNS as $pattern) {
            $text = preg_replace_callback($pattern, function (array $matches) {
                // Sisakan 3 digit terakhir, sisanya jadi bintang
                $tail = substr($matches[2], -3);
                $stars = str_repeat('*', max(0, strlen($matches[2]) - 3));

                return $matches[1].$stars.$tail;
            }, $text);
        }

        return $text;
    }

    /** Apakah teks mengandung pola nomor telepon (untuk peringatan UI). */
    public static function contains(string $text): bool
    {
        foreach (self::PATTERNS as $pattern) {
            if (preg_match($pattern, $text)) {
                return true;
            }
        }

        return false;
    }
}
