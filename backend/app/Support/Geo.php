<?php

namespace App\Support;

/**
 * Utilitas geografis untuk perhitungan jarak antar koordinat.
 */
class Geo
{
    /**
     * Jarak haversine antar dua titik koordinat (kilometer).
     */
    public static function distanceKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadius = 6371.0;

        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lat2 - $lng1);

        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return $earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }

    /**
     * Ekspresi SQL haversine (km) terhadap koordinat partner.
     * Dipakai untuk menghitung jarak per baris di query katalog.
     *
     * @return string ekspresi SQL yang menghasilkan nilai km.
     */
    public static function haversineSql(float $lat, float $lng): string
    {
        $lat = (string) $lat;
        $lng = (string) $lng;

        return "(
            6371 * 2 * ATAN2(
                SQRT(
                    POW(SIN(RADIANS(pp.latitude - {$lat}) / 2), 2)
                    + COS(RADIANS({$lat})) * COS(RADIANS(pp.latitude))
                    * POW(SIN(RADIANS(pp.longitude - {$lng}) / 2), 2)
                ),
                SQRT(1 - (
                    POW(SIN(RADIANS(pp.latitude - {$lat}) / 2), 2)
                    + COS(RADIANS({$lat})) * COS(RADIANS(pp.latitude))
                    * POW(SIN(RADIANS(pp.longitude - {$lng}) / 2), 2)
                ))
            )
        )";
    }
}
