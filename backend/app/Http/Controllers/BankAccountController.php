<?php

namespace App\Http\Controllers;

use App\Models\PartnerBankAccount;
use App\Models\PartnerProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/**
 * Rekening bank / e-wallet Mitra untuk penarikan saldo.
 * Daftar channel mengacu pada Xendit Disbursement channels.
 */
class BankAccountController extends Controller
{
    // Channel yang didukung Xendit untuk disbursement (bank transfer & e-wallet)
    // Referensi: https://developers.xendit.co/api-reference/#disbursement-channels
    private const SUPPORTED_CHANNELS = [
        // Bank umum Indonesia
        'BCA', 'MANDIRI', 'BRI', 'BNI', 'PERMATA', 'CIMB', 'DANAMON',
        'MAYBANK', 'OCBC', 'PANIN', 'BTN', 'BSI', 'BNC',
        // E-wallet / dompet digital
        'OVO', 'DANA', 'LINKAJA', 'SHOPEEPAY',
        // Bank digital
        'JAGO', 'NEO_COMMERCE', 'SEABANK',
    ];

    private const EWALLET_CHANNELS = ['OVO', 'DANA', 'LINKAJA', 'SHOPEEPAY'];

    /**
     * Daftar rekening tersimpan Mitra (data aman, nomor disamarkan).
     */
    public function index(Request $request): JsonResponse
    {
        $accounts = PartnerBankAccount::where('user_id', $request->user()->id)
            ->orderByDesc('is_default')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => $accounts->map->toSafeArray()->values(),
            'supported_channels' => $this->channelList(),
        ]);
    }

    /**
     * Tambah rekening baru. Memerlukan konfirmasi password.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'channel_code' => ['required', 'string', 'in:'.implode(',', self::SUPPORTED_CHANNELS)],
            'account_number' => ['required', 'string', 'min:5', 'max:30'],
            'account_holder_name' => ['required', 'string', 'max:100'],
            'password' => ['required', 'string'],
            'set_as_default' => ['boolean'],
        ], [
            'channel_code.in' => 'Channel yang dipilih tidak didukung.',
        ]);

        // Konfirmasi password
        if (! Hash::check($validated['password'], $request->user()->password)) {
            return response()->json(['message' => 'Password salah.'], 422);
        }

        $partner = $request->user();

        // Bandingkan nama rekening dengan nama KTP (abaikan huruf besar/kecil dan spasi)
        $profile = PartnerProfile::where('user_id', $partner->id)->first();
        $nameMismatch = false;
        if ($profile && $profile->legal_name) {
            $normalize = fn (string $s): string => strtolower(preg_replace('/\s+/', ' ', trim($s)));
            $nameMismatch = $normalize($validated['account_holder_name']) !== $normalize($profile->legal_name);
        }

        $channelCode = strtoupper($validated['channel_code']);
        $isEwallet = in_array($channelCode, self::EWALLET_CHANNELS, true);
        $accountNumber = preg_replace('/\D/', '', $validated['account_number']);
        $last4 = substr($accountNumber, -4);

        if (strlen($last4) < 4) {
            $last4 = str_pad($last4, 4, '0', STR_PAD_LEFT);
        }

        // Jadikan default bila ini yang pertama atau diminta
        $isFirst = PartnerBankAccount::where('user_id', $partner->id)->doesntExist();
        $setDefault = $isFirst || ($validated['set_as_default'] ?? false);

        if ($setDefault) {
            PartnerBankAccount::where('user_id', $partner->id)->update(['is_default' => false]);
        }

        $account = PartnerBankAccount::create([
            'user_id' => $partner->id,
            'channel_code' => $channelCode,
            'channel_category' => $isEwallet ? 'ewallet' : 'bank',
            'account_number_encrypted' => PartnerBankAccount::encryptAccountNumber($accountNumber),
            'account_number_last4' => $last4,
            'account_holder_name' => $validated['account_holder_name'],
            'name_mismatch_flagged' => $nameMismatch,
            'is_default' => $setDefault,
        ]);

        return response()->json([
            'account' => $account->toSafeArray(),
            'name_mismatch' => $nameMismatch,
            'message' => $nameMismatch
                ? 'Rekening ditambahkan. Nama tidak cocok dengan KTP — akan ditinjau admin.'
                : 'Rekening berhasil ditambahkan.',
        ], 201);
    }

    /**
     * Jadikan rekening sebagai default. Memerlukan konfirmasi password.
     */
    public function setDefault(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string'],
        ]);

        if (! Hash::check($validated['password'], $request->user()->password)) {
            return response()->json(['message' => 'Password salah.'], 422);
        }

        $account = PartnerBankAccount::where('user_id', $request->user()->id)->findOrFail($id);

        PartnerBankAccount::where('user_id', $request->user()->id)->update(['is_default' => false]);
        $account->update(['is_default' => true]);

        return response()->json(['message' => 'Rekening dijadikan default.']);
    }

    /**
     * Hapus rekening. Tidak bisa hapus bila ada penarikan yang masih diproses.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string'],
        ]);

        if (! Hash::check($validated['password'], $request->user()->password)) {
            return response()->json(['message' => 'Password salah.'], 422);
        }

        $account = PartnerBankAccount::where('user_id', $request->user()->id)->findOrFail($id);

        // Jangan hapus bila ada withdrawal pending yang merujuk rekening ini
        $hasPending = $account->partner()
            ->first()
            ->withdrawals()
            ->whereIn('status', ['submitted', 'processing'])
            ->where('bank_account_id', $account->id)
            ->exists();

        if ($hasPending) {
            return response()->json(['message' => 'Rekening sedang digunakan untuk penarikan yang diproses.'], 422);
        }

        $account->delete();

        return response()->json(['message' => 'Rekening berhasil dihapus.']);
    }

    /**
     * Daftar channel yang didukung beserta labelnya.
     *
     * @return array<int, array{code: string, label: string, category: string}>
     */
    private function channelList(): array
    {
        $labels = [
            'BCA' => 'Bank Central Asia (BCA)', 'MANDIRI' => 'Bank Mandiri',
            'BRI' => 'Bank BRI', 'BNI' => 'Bank BNI',
            'PERMATA' => 'Bank Permata', 'CIMB' => 'CIMB Niaga',
            'DANAMON' => 'Bank Danamon', 'MAYBANK' => 'Maybank',
            'OCBC' => 'OCBC NISP', 'PANIN' => 'Bank Panin',
            'BTN' => 'Bank BTN', 'BSI' => 'Bank Syariah Indonesia (BSI)',
            'BNC' => 'Bank Neo Commerce', 'JAGO' => 'Bank Jago',
            'NEO_COMMERCE' => 'Bank Neo Commerce', 'SEABANK' => 'SeaBank',
            'OVO' => 'OVO', 'DANA' => 'DANA',
            'LINKAJA' => 'LinkAja', 'SHOPEEPAY' => 'ShopeePay',
        ];

        return array_map(function (string $code) use ($labels): array {
            return [
                'code' => $code,
                'label' => $labels[$code] ?? $code,
                'category' => in_array($code, self::EWALLET_CHANNELS, true) ? 'ewallet' : 'bank',
            ];
        }, self::SUPPORTED_CHANNELS);
    }
}
