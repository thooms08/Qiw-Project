<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\AppSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Kelola pengaturan sistem aplikasi oleh Admin.
 * Setiap perubahan dicatat di jejak audit (nilai sebelum dan sesudah).
 */
class AdminSettingController extends Controller
{
    /**
     * Definisi pengaturan yang dapat dikelola Admin:
     * key → [label, description, type, unit, min, max, group]
     *
     * @return array<string, array<string, mixed>>
     */
    private function settingDefinitions(): array
    {
        return [
            // Grup: Komisi & Keuangan
            'commission_rate' => [
                'label' => 'Persentase Komisi Platform',
                'description' => 'Persentase komisi dari total biaya order yang masuk ke platform. Tidak boleh melebihi persentase DP (40%).',
                'type' => 'integer',
                'unit' => '%',
                'min' => 0,
                'max' => 40,
                'group' => 'Komisi & Keuangan',
            ],
            'withdrawal_minimum_amount' => [
                'label' => 'Minimum Penarikan Saldo',
                'description' => 'Nominal minimum penarikan saldo Mitra (Rupiah). Tidak boleh di bawah batas minimum disbursement Xendit.',
                'type' => 'integer',
                'unit' => 'Rp',
                'min' => 10000,
                'max' => 500000,
                'group' => 'Komisi & Keuangan',
            ],
            'partner_cash_commission_limit' => [
                'label' => 'Batas Tagihan Komisi Tunai',
                'description' => 'Tagihan komisi tunai Mitra (Rupiah) sebelum order tunai baru diblokir.',
                'type' => 'integer',
                'unit' => 'Rp',
                'min' => 0,
                'max' => 10000000,
                'group' => 'Komisi & Keuangan',
            ],

            // Grup: Batas Waktu
            'partner_response_timeout_minutes' => [
                'label' => 'Batas Waktu Respons Mitra',
                'description' => 'Batas waktu Mitra merespons order masuk sebelum order dibatalkan otomatis (menit).',
                'type' => 'integer',
                'unit' => 'menit',
                'min' => 1,
                'max' => 1440,
                'group' => 'Batas Waktu',
            ],
            'payment_timeout_minutes' => [
                'label' => 'Batas Waktu Pembayaran DP',
                'description' => 'Batas waktu pembayaran DP via Xendit sebelum invoice kadaluarsa (menit).',
                'type' => 'integer',
                'unit' => 'menit',
                'min' => 5,
                'max' => 1440,
                'group' => 'Batas Waktu',
            ],
            'customer_proof_timeout_minutes' => [
                'label' => 'Batas Waktu Bukti Customer',
                'description' => 'Batas waktu Customer mengunggah foto bukti setelah Mitra konfirmasi selesai (menit).',
                'type' => 'integer',
                'unit' => 'menit',
                'min' => 10,
                'max' => 10080,
                'group' => 'Batas Waktu',
            ],

            // Grup: ETA Perjalanan
            'eta_road_factor' => [
                'label' => 'Faktor Jalan ETA',
                'description' => 'Pengali jarak garis lurus ke estimasi jarak jalan (1.0 = langsung, 1.5 = memutar 50%).',
                'type' => 'float',
                'unit' => 'x',
                'min' => 1.0,
                'max' => 3.0,
                'group' => 'ETA Perjalanan',
            ],
            'eta_avg_speed_kmh' => [
                'label' => 'Kecepatan Rata-rata Mitra',
                'description' => 'Kecepatan rata-rata asumsi Mitra menuju lokasi (km/jam) untuk perhitungan ETA.',
                'type' => 'integer',
                'unit' => 'km/jam',
                'min' => 5,
                'max' => 100,
                'group' => 'ETA Perjalanan',
            ],
            'eta_prep_minutes' => [
                'label' => 'Waktu Persiapan Mitra',
                'description' => 'Waktu persiapan Mitra sebelum berangkat (menit), ditambahkan ke estimasi perjalanan di halaman checkout.',
                'type' => 'integer',
                'unit' => 'menit',
                'min' => 0,
                'max' => 60,
                'group' => 'ETA Perjalanan',
            ],

            // Grup: Pembatasan Bisnis
            'business_restrictions_enabled' => [
                'label' => 'Aktifkan Pembatasan Bisnis',
                'description' => 'Aktifkan batas pembatalan harian dan batas order aktif per Customer. Nonaktifkan saat development.',
                'type' => 'boolean',
                'unit' => null,
                'min' => null,
                'max' => null,
                'group' => 'Pembatasan Bisnis',
            ],
            'max_cancellations_per_day_per_customer' => [
                'label' => 'Maks. Pembatalan per Hari',
                'description' => 'Jumlah maksimum pembatalan order Customer per hari (berlaku bila pembatasan bisnis aktif).',
                'type' => 'integer',
                'unit' => 'kali',
                'min' => 1,
                'max' => 20,
                'group' => 'Pembatasan Bisnis',
            ],
            'max_active_orders_per_customer' => [
                'label' => 'Maks. Order Aktif per Customer',
                'description' => 'Jumlah maksimum order aktif per Customer (berlaku bila pembatasan bisnis aktif).',
                'type' => 'integer',
                'unit' => 'order',
                'min' => 1,
                'max' => 50,
                'group' => 'Pembatasan Bisnis',
            ],

            // Grup: Lokasi
            'work_start_location_threshold_meters' => [
                'label' => 'Jarak Toleransi Mulai Kerja',
                'description' => 'Jarak maksimum Mitra ke lokasi order saat memulai pekerjaan (meter). Order ditandai bila melebihi ini.',
                'type' => 'integer',
                'unit' => 'meter',
                'min' => 50,
                'max' => 10000,
                'group' => 'Lokasi',
            ],
        ];
    }

    /**
     * Daftar semua pengaturan yang dapat dikelola, dikelompokkan.
     */
    public function index(): JsonResponse
    {
        Gate::authorize('admin.settings.manage');

        $definitions = $this->settingDefinitions();
        $keys = array_keys($definitions);

        $rows = AppSetting::whereIn('key', $keys)->get()->keyBy('key');

        $groups = [];
        foreach ($definitions as $key => $def) {
            $group = $def['group'];
            if (! isset($groups[$group])) {
                $groups[$group] = [];
            }

            $rawValue = $rows->get($key)?->value ?? null;
            $groups[$group][] = [
                'key' => $key,
                'label' => $def['label'],
                'description' => $def['description'],
                'type' => $def['type'],
                'unit' => $def['unit'],
                'min' => $def['min'],
                'max' => $def['max'],
                'value' => $this->castValue($rawValue, $def['type']),
            ];
        }

        return response()->json(['groups' => $groups]);
    }

    /**
     * Perbarui satu pengaturan. Divalidasi sesuai definisi.
     * Dicatat di jejak audit dengan nilai sebelum dan sesudah.
     */
    public function update(Request $request, string $key): JsonResponse
    {
        Gate::authorize('admin.settings.manage');

        $definitions = $this->settingDefinitions();
        if (! isset($definitions[$key])) {
            return response()->json(['message' => 'Pengaturan tidak ditemukan.'], 404);
        }

        $def = $definitions[$key];

        $validated = $request->validate([
            'value' => ['required'],
        ]);

        $rawValue = $validated['value'];
        $this->validateSettingValue($key, $rawValue, $def);

        $oldRaw = AppSetting::get($key);
        $oldValue = $this->castValue((string) $oldRaw, $def['type']);
        $newValue = $this->castValue((string) $rawValue, $def['type']);

        AppSetting::set($key, (string) $rawValue);

        AdminAuditLog::record(
            admin: $request->user(),
            action: 'setting.updated',
            targetType: 'app_setting',
            targetId: null,
            targetLabel: $def['label'],
            oldValues: ['key' => $key, 'value' => $oldValue],
            newValues: ['key' => $key, 'value' => $newValue],
            ipAddress: $request->ip(),
        );

        return response()->json([
            'message' => 'Pengaturan "'.$def['label'].'" berhasil diperbarui.',
            'key' => $key,
            'value' => $newValue,
        ]);
    }

    /**
     * @param  array<string, mixed>  $def
     *
     * @throws ValidationException
     */
    private function validateSettingValue(string $key, mixed $value, array $def): void
    {
        $type = $def['type'];

        if ($type === 'boolean') {
            if (! in_array((string) $value, ['true', 'false', '1', '0'], true)) {
                throw ValidationException::withMessages([
                    'value' => ['Nilai harus berupa true atau false.'],
                ]);
            }

            return;
        }

        if ($type === 'integer') {
            if (! is_numeric($value) || (int) $value != $value) {
                throw ValidationException::withMessages([
                    'value' => ['Nilai harus berupa bilangan bulat.'],
                ]);
            }
            $intVal = (int) $value;
            if ($def['min'] !== null && $intVal < $def['min']) {
                throw ValidationException::withMessages([
                    'value' => ["Nilai minimal {$def['min']}."],
                ]);
            }
            if ($def['max'] !== null && $intVal > $def['max']) {
                throw ValidationException::withMessages([
                    'value' => ["Nilai maksimal {$def['max']}."],
                ]);
            }

            return;
        }

        if ($type === 'float') {
            if (! is_numeric($value)) {
                throw ValidationException::withMessages([
                    'value' => ['Nilai harus berupa angka desimal.'],
                ]);
            }
            $floatVal = (float) $value;
            if ($def['min'] !== null && $floatVal < $def['min']) {
                throw ValidationException::withMessages([
                    'value' => ["Nilai minimal {$def['min']}."],
                ]);
            }
            if ($def['max'] !== null && $floatVal > $def['max']) {
                throw ValidationException::withMessages([
                    'value' => ["Nilai maksimal {$def['max']}."],
                ]);
            }
        }
    }

    private function castValue(?string $raw, string $type): mixed
    {
        if ($raw === null) {
            return null;
        }

        return match ($type) {
            'integer' => (int) $raw,
            'float' => (float) $raw,
            'boolean' => in_array($raw, ['true', '1'], true),
            default => $raw,
        };
    }
}
