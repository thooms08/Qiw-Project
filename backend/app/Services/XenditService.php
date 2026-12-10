<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Klien Xendit (Invoice API).
 *
 * Memakai HTTP Basic Auth: secret key sebagai username, password kosong.
 * Semua panggilan memakai timeout dan error handling rapi.
 * Secret key tidak pernah ditulis ke log.
 */
class XenditService
{
    private string $baseUrl;

    private string $secretKey;

    private int $timeoutSeconds = 15;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('xendit.base_url', 'https://api.xendit.co'), '/');
        $this->secretKey = (string) config('xendit.secret_key', '');
    }

    /** Apakah kunci Xendit sudah dikonfigurasi. */
    public function isConfigured(): bool
    {
        return ! empty($this->secretKey);
    }

    /**
     * Buat Invoice Xendit untuk pembayaran DP.
     *
     * @param  array{
     *   external_id: string,
     *   amount: int,
     *   description: string,
     *   customer_name: string,
     *   customer_email: string,
     *   success_redirect_url: string,
     *   failure_redirect_url: string,
     *   expiry_minutes: int,
     * }  $params
     * @return array{id: string, invoice_url: string, expiry_date: string}
     *
     * @throws \RuntimeException
     */
    public function createInvoice(array $params): array
    {
        $this->assertConfigured();

        $expiryDate = now()->addMinutes($params['expiry_minutes'] ?? 60)->toISOString();

        $payload = [
            'external_id' => $params['external_id'],
            'amount' => $params['amount'],
            'description' => $params['description'],
            'customer' => [
                'given_names' => $params['customer_name'],
                'email' => $params['customer_email'],
            ],
            'currency' => 'IDR',
            'invoice_duration' => ($params['expiry_minutes'] ?? 60) * 60,
            'success_redirect_url' => $params['success_redirect_url'],
            'failure_redirect_url' => $params['failure_redirect_url'],
        ];

        try {
            $response = Http::withBasicAuth($this->secretKey, '')
                ->timeout($this->timeoutSeconds)
                ->withHeaders(['Accept' => 'application/json'])
                ->post("{$this->baseUrl}/v2/invoices", $payload);
        } catch (ConnectionException $e) {
            Log::error('Xendit createInvoice: connection failed', ['error' => $e->getMessage()]);
            throw new \RuntimeException('Layanan pembayaran tidak dapat dihubungi. Coba lagi dalam beberapa saat.');
        }

        if (! $response->successful()) {
            $body = $response->json();
            Log::error('Xendit createInvoice: failed', ['status' => $response->status(), 'error_code' => $body['error_code'] ?? null]);
            throw new \RuntimeException('Gagal membuat halaman pembayaran: '.($body['message'] ?? 'unknown error'));
        }

        $data = $response->json();

        return [
            'id' => $data['id'],
            'invoice_url' => $data['invoice_url'],
            'expiry_date' => $data['expiry_date'] ?? $expiryDate,
        ];
    }

    /**
     * Ambil status invoice langsung dari Xendit (pengecekan balik).
     *
     * @return array{status: string, paid_amount: int|null, payment_channel: string|null}
     */
    public function getInvoice(string $invoiceId): array
    {
        $this->assertConfigured();

        try {
            $response = Http::withBasicAuth($this->secretKey, '')
                ->timeout($this->timeoutSeconds)
                ->get("{$this->baseUrl}/v2/invoices/{$invoiceId}");
        } catch (ConnectionException $e) {
            throw new \RuntimeException('Gagal memverifikasi status pembayaran: koneksi gagal.');
        }

        if (! $response->successful()) {
            throw new \RuntimeException('Gagal memverifikasi status pembayaran dari Xendit.');
        }

        $data = $response->json();

        return [
            'status' => strtolower($data['status'] ?? 'unknown'),
            'paid_amount' => isset($data['paid_amount']) ? (int) $data['paid_amount'] : null,
            'payment_channel' => $data['payment_channel'] ?? null,
            'payment_method' => $data['payment_method'] ?? null,
        ];
    }

    /**
     * Expire invoice yang belum dibayar (saat order dibatalkan).
     */
    public function expireInvoice(string $invoiceId): bool
    {
        if (! $this->isConfigured()) {
            return false;
        }

        try {
            $response = Http::withBasicAuth($this->secretKey, '')
                ->timeout($this->timeoutSeconds)
                ->post("{$this->baseUrl}/invoices/{$invoiceId}/expire");

            return $response->successful();
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Buat refund via Xendit.
     * Mengembalikan ['success' => bool, 'refund_id' => string|null, 'manual' => bool]
     */
    public function createRefund(array $params): array
    {
        $this->assertConfigured();

        $payload = [
            'external_id' => $params['idempotency_key'],
            'amount' => $params['amount'],
            'reason' => $params['reason'] ?? 'OTHERS',
        ];

        try {
            $response = Http::withBasicAuth($this->secretKey, '')
                ->timeout($this->timeoutSeconds)
                ->withHeaders(['Idempotency-key' => $params['idempotency_key']])
                ->post("{$this->baseUrl}/refunds", array_merge($payload, [
                    'invoice_id' => $params['invoice_id'],
                ]));
        } catch (ConnectionException $e) {
            Log::error('Xendit createRefund: connection failed', ['error' => $e->getMessage()]);

            return ['success' => false, 'refund_id' => null, 'manual' => false, 'error' => 'connection_failed'];
        }

        if ($response->successful()) {
            $data = $response->json();

            return [
                'success' => true,
                'refund_id' => $data['id'] ?? null,
                'reference_id' => $data['reference_id'] ?? null,
                'manual' => false,
                'response' => $data,
            ];
        }

        $body = $response->json();
        $errorCode = $body['error_code'] ?? '';

        // Channel tidak mendukung auto-refund → proses manual
        $manualCodes = [
            'REFUND_NOT_SUPPORTED_FOR_PAYMENT_METHOD',
            'REFUND_NOT_SUPPORTED',
            'CANNOT_REFUND_ON_UNSUPPORTED_CHANNEL',
        ];

        if (in_array($errorCode, $manualCodes, true)) {
            Log::warning('Xendit createRefund: manual required', ['error_code' => $errorCode]);

            return ['success' => false, 'refund_id' => null, 'manual' => true, 'error' => $errorCode, 'response' => $body];
        }

        Log::error('Xendit createRefund: failed', ['status' => $response->status(), 'error_code' => $errorCode]);

        return ['success' => false, 'refund_id' => null, 'manual' => false, 'error' => $errorCode, 'response' => $body];
    }

    /**
     * Verifikasi callback token Xendit menggunakan perbandingan waktu-konstan.
     */
    public function verifyCallbackToken(string $token): bool
    {
        $expected = (string) config('xendit.callback_token', '');

        return ! empty($expected) && hash_equals($expected, $token);
    }

    /**
     * Buat disbursement (pengiriman dana ke rekening bank / e-wallet).
     * Endpoint: POST /disbursements
     * Referensi: https://developers.xendit.co/api-reference/#create-disbursement
     *
     * @param  array{external_id: string, amount: int, bank_code: string, account_holder_name: string, account_number: string, description: string, idempotency_key: string}  $params
     * @return array{id: string, status: string, ...}
     */
    public function createDisbursement(array $params): array
    {
        $this->assertConfigured();

        $payload = [
            'external_id' => $params['external_id'],
            'amount' => $params['amount'],
            'bank_code' => $params['bank_code'],
            'account_holder_name' => $params['account_holder_name'],
            'account_number' => $params['account_number'],
            'description' => $params['description'] ?? 'Penarikan Saldo QIW',
        ];

        try {
            $response = Http::withBasicAuth($this->secretKey, '')
                ->timeout($this->timeoutSeconds)
                ->withHeaders(['X-IDEMPOTENCY-KEY' => $params['idempotency_key']])
                ->post("{$this->baseUrl}/disbursements", $payload);
        } catch (ConnectionException $e) {
            Log::error('Xendit createDisbursement: connection failed', ['error' => $e->getMessage()]);
            throw new \RuntimeException('Gagal menghubungi layanan pembayaran. Coba lagi nanti.');
        }

        if ($response->successful()) {
            return $response->json();
        }

        $body = $response->json();
        $errorCode = $body['error_code'] ?? 'UNKNOWN';
        Log::error('Xendit createDisbursement: failed', [
            'status' => $response->status(),
            'error_code' => $errorCode,
        ]);

        throw new \RuntimeException($errorCode);
    }

    private function assertConfigured(): void
    {
        if (! $this->isConfigured()) {
            throw new \RuntimeException('Xendit belum dikonfigurasi. Hubungi administrator.');
        }
    }
}
