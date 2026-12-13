<?php

namespace App\Services;

use App\Exceptions\XenditException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Klien Xendit (Invoice & Disbursement API).
 *
 * Memakai HTTP Basic Auth: secret key sebagai username, password kosong.
 * Semua panggilan memakai timeout dan error handling terklasifikasi.
 * Secret key, token, dan data pribadi tidak pernah ditulis ke log.
 */
class XenditService
{
    private string $baseUrl;

    private string $secretKey;

    private int $connectTimeoutSeconds;

    private int $timeoutSeconds;

    public function __construct()
    {
        $configuredBase = trim((string) config('xendit.base_url', 'https://api.xendit.co'));
        $this->baseUrl = rtrim($configuredBase !== '' ? $configuredBase : 'https://api.xendit.co', '/');
        $this->secretKey = trim((string) config('xendit.secret_key', ''));
        $this->connectTimeoutSeconds = max(3, (int) config('xendit.connect_timeout_seconds', 10));
        $this->timeoutSeconds = max(10, (int) config('xendit.timeout_seconds', 30));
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
     *   order_id?: int|null,
     *   order_code?: string|null,
     *   external_id: string,
     *   amount: int,
     *   description: string,
     *   customer_name: string,
     *   customer_email: string,
     *   success_redirect_url: string,
     *   failure_redirect_url: string,
     *   callback_url?: string|null,
     *   expiry_minutes: int,
     * }  $params
     * @return array{id: string, invoice_url: string, expiry_date: string}
     *
     * @throws XenditException
     */
    public function createInvoice(array $params): array
    {
        $this->assertConfigured();

        $orderId = $params['order_id'] ?? null;
        $orderCode = $params['order_code'] ?? null;
        $externalId = (string) ($params['external_id'] ?? '');
        $amount = (int) ($params['amount'] ?? 0);
        $minDp = (int) config('xendit.minimum_dp_amount', 10000);

        if ($amount <= 0 || $amount < $minDp) {
            Log::warning('Xendit createInvoice: invalid amount blocked', [
                'order_id' => $orderId,
                'order_code' => $orderCode,
                'external_id' => $externalId,
                'amount' => $amount,
                'minimum_dp' => $minDp,
            ]);

            throw new XenditException(
                'Nominal DP tidak valid atau di bawah batas minimum pembayaran (Rp '.number_format($minDp, 0, ',', '.').').',
                'validation',
                422
            );
        }

        $customerName = trim((string) ($params['customer_name'] ?? '')) ?: 'Pelanggan QIW';
        $customerEmail = trim((string) ($params['customer_email'] ?? ''));

        if ($customerEmail === '' || ! filter_var($customerEmail, FILTER_VALIDATE_EMAIL)) {
            Log::warning('Xendit createInvoice: invalid customer email', [
                'order_id' => $orderId,
                'order_code' => $orderCode,
                'external_id' => $externalId,
                'amount' => $amount,
            ]);

            throw new XenditException(
                'Email pelanggan pada akun tidak valid untuk pembayaran online.',
                'validation',
                422
            );
        }

        $expiryMinutes = max(5, (int) ($params['expiry_minutes'] ?? 60));
        $expiryDate = now()->addMinutes($expiryMinutes)->toISOString();

        $payload = [
            'external_id' => $externalId,
            'amount' => $amount,
            'description' => trim((string) ($params['description'] ?? '')) ?: "Pembayaran DP QIW ({$externalId})",
            'customer' => [
                'given_names' => $customerName,
                'email' => $customerEmail,
            ],
            'currency' => 'IDR',
            'invoice_duration' => $expiryMinutes * 60,
            'success_redirect_url' => $params['success_redirect_url'],
            'failure_redirect_url' => $params['failure_redirect_url'],
        ];

        $callbackUrl = trim((string) ($params['callback_url'] ?? ''));
        if ($callbackUrl !== '') {
            $payload['callback_url'] = $callbackUrl;
        }

        try {
            $response = Http::withBasicAuth($this->secretKey, '')
                ->connectTimeout($this->connectTimeoutSeconds)
                ->timeout($this->timeoutSeconds)
                ->withHeaders(['Accept' => 'application/json'])
                ->post("{$this->baseUrl}/v2/invoices", $payload);
        } catch (ConnectionException $e) {
            $exceptionType = $this->classifyConnectionError($e->getMessage());

            Log::error('Xendit createInvoice: connection failed', [
                'exception_type' => $exceptionType,
                'order_id' => $orderId,
                'order_code' => $orderCode,
                'external_id' => $externalId,
                'amount' => $amount,
                'base_url' => $this->baseUrl,
                'error' => $e->getMessage(),
            ]);

            if ($exceptionType === 'ssl') {
                throw new XenditException(
                    'Sambungan aman ke layanan pembayaran gagal. Periksa sertifikat SSL server atau hubungi administrator.',
                    'ssl',
                    503
                );
            }

            throw new XenditException(
                'Layanan pembayaran tidak dapat dihubungi. Coba lagi dalam beberapa saat.',
                $exceptionType,
                503
            );
        }

        if (! $response->successful()) {
            $status = $response->status();
            $body = $response->json();
            $bodyArray = is_array($body) ? $body : [];
            $errorCode = $bodyArray['error_code'] ?? null;
            $xenditMessage = $bodyArray['message'] ?? $response->reason();

            Log::error('Xendit createInvoice: API error', [
                'http_status' => $status,
                'error_code' => $errorCode,
                'xendit_message' => $xenditMessage,
                'order_id' => $orderId,
                'order_code' => $orderCode,
                'external_id' => $externalId,
                'amount' => $amount,
            ]);

            if (in_array($status, [401, 403], true)) {
                throw new XenditException(
                    'Konfigurasi izin layanan pembayaran bermasalah. Hubungi administrator.',
                    'auth',
                    503
                );
            }

            if ($status >= 400 && $status < 500) {
                throw new XenditException(
                    'Pembayaran tidak dapat dibuat saat ini. Periksa kembali detail pesanan atau pilih metode tunai.',
                    'validation',
                    422
                );
            }

            throw new XenditException(
                'Layanan pembayaran sedang mengalami gangguan. Coba lagi dalam beberapa saat.',
                'server',
                502
            );
        }

        $data = $response->json();
        if (! is_array($data) || empty($data['id']) || empty($data['invoice_url'])) {
            Log::error('Xendit createInvoice: malformed response', [
                'http_status' => $response->status(),
                'order_id' => $orderId,
                'order_code' => $orderCode,
                'external_id' => $externalId,
                'amount' => $amount,
            ]);

            throw new XenditException(
                'Respons layanan pembayaran tidak lengkap. Coba lagi dalam beberapa saat.',
                'server',
                502
            );
        }

        return [
            'id' => $data['id'],
            'invoice_url' => $data['invoice_url'],
            'expiry_date' => $data['expiry_date'] ?? $expiryDate,
        ];
    }

    /**
     * Ambil status invoice langsung dari Xendit (pengecekan balik).
     *
     * @return array{status: string, paid_amount: int|null, payment_channel: string|null, payment_method: string|null}
     */
    public function getInvoice(string $invoiceId, int $timeoutOverrideSeconds = 0): array
    {
        $this->assertConfigured();

        $timeout = $timeoutOverrideSeconds > 0 ? $timeoutOverrideSeconds : $this->timeoutSeconds;

        try {
            $response = Http::withBasicAuth($this->secretKey, '')
                ->connectTimeout(min($this->connectTimeoutSeconds, $timeout))
                ->timeout($timeout)
                ->get("{$this->baseUrl}/v2/invoices/{$invoiceId}");
        } catch (ConnectionException $e) {
            throw new XenditException('Gagal memverifikasi status pembayaran: koneksi gagal.', 'connection', 503);
        }

        if (! $response->successful()) {
            throw new XenditException('Gagal memverifikasi status pembayaran dari Xendit.', 'server', 502);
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
                ->connectTimeout($this->connectTimeoutSeconds)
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
                ->connectTimeout($this->connectTimeoutSeconds)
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

        // Channel tidak mendukung auto-refund -> proses manual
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
                ->connectTimeout($this->connectTimeoutSeconds)
                ->timeout($this->timeoutSeconds)
                ->withHeaders(['X-IDEMPOTENCY-KEY' => $params['idempotency_key']])
                ->post("{$this->baseUrl}/disbursements", $payload);
        } catch (ConnectionException $e) {
            Log::error('Xendit createDisbursement: connection failed', ['error' => $e->getMessage()]);
            throw new XenditException('Gagal menghubungi layanan pembayaran. Coba lagi nanti.', 'connection', 503);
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

    private function classifyConnectionError(string $message): string
    {
        $lower = strtolower($message);

        if (str_contains($lower, 'ssl') || str_contains($lower, 'certificate') || str_contains($lower, 'curl error 60')) {
            return 'ssl';
        }

        if (str_contains($lower, 'timed out') || str_contains($lower, 'curl error 28')) {
            return 'timeout';
        }

        if (str_contains($lower, 'could not resolve host') || str_contains($lower, 'curl error 6')) {
            return 'dns';
        }

        return 'connection';
    }

    private function assertConfigured(): void
    {
        if (! $this->isConfigured()) {
            Log::error('Xendit configuration error: secret_key is empty');
            throw new XenditException('Layanan pembayaran belum dikonfigurasi. Hubungi administrator.', 'config', 503);
        }

        $baseHost = parse_url($this->baseUrl, PHP_URL_HOST);
        $baseScheme = parse_url($this->baseUrl, PHP_URL_SCHEME);
        $appHost = parse_url((string) config('app.url', ''), PHP_URL_HOST);

        if (! $baseHost || ! in_array($baseScheme, ['http', 'https'], true)) {
            Log::error('Xendit configuration error: invalid base_url', [
                'base_url' => $this->baseUrl,
            ]);
            throw new XenditException(
                'Konfigurasi alamat layanan pembayaran tidak valid. Hubungi administrator.',
                'config',
                503
            );
        }

        if ($appHost && strcasecmp($baseHost, $appHost) === 0) {
            Log::error('Xendit configuration error: XENDIT_BASE_URL matches APP_URL instead of Xendit API', [
                'base_url' => $this->baseUrl,
                'expected_base_url' => 'https://api.xendit.co',
            ]);
            throw new XenditException(
                'Konfigurasi alamat layanan pembayaran keliru. Hubungi administrator.',
                'config',
                503
            );
        }
    }
}
