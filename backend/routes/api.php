<?php

use App\Http\Controllers\AdditionalProofController;
use App\Http\Controllers\Admin\AdminAdditionalProofController;
use App\Http\Controllers\Admin\AdminAddressChangeController;
use App\Http\Controllers\Admin\AdminAuditController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminOrderController;
use App\Http\Controllers\Admin\AdminRefundController;
use App\Http\Controllers\Admin\AdminRegistrationController;
use App\Http\Controllers\Admin\AdminSettingController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\Admin\AdminWithdrawalController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BankAccountController;
use App\Http\Controllers\BroadcastController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\CustomerReviewController;
use App\Http\Controllers\NikController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\OrderProofController;
use App\Http\Controllers\Partner\AuthPartnerController;
use App\Http\Controllers\Partner\DashboardController;
use App\Http\Controllers\Partner\PartnerAddressChangeController;
use App\Http\Controllers\GoogleAuthController;
use App\Http\Controllers\Partner\PartnerServiceController;
use App\Http\Controllers\Partner\RegistrationController;
use App\Http\Controllers\PartnerLedgerController;
use App\Http\Controllers\PartnerOrderController;
use App\Http\Controllers\PartnerReviewController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProfilePasswordController;
use App\Http\Controllers\ProfilePhotoController;
use App\Http\Controllers\ProfileUsernameController;
use App\Http\Controllers\RegionController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\ReviewReplyController;
use App\Http\Controllers\ServiceDetailController;
use App\Http\Controllers\TermsController;
use App\Http\Controllers\WithdrawalController;
use App\Http\Controllers\XenditWebhookController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Auth
|--------------------------------------------------------------------------
*/
Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])->name('auth.login');
    Route::post('register', [AuthController::class, 'register'])->name('auth.register');

    // Login Google (khusus Customer)
    Route::get('google/redirect', [GoogleAuthController::class, 'redirect'])->name('auth.google.redirect');
    Route::get('google/callback', [GoogleAuthController::class, 'callback'])->name('auth.google.callback');
    Route::post('google/exchange', [GoogleAuthController::class, 'exchange'])
        ->middleware('throttle:20,1')
        ->name('auth.google.exchange');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::get('me', [AuthController::class, 'me'])->name('auth.me');
    });
});

/*
|--------------------------------------------------------------------------
| Profil pengguna
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/profile', [ProfileController::class, 'show'])->name('profile.show');
    Route::patch('/profile/info', [ProfileController::class, 'updateInfo'])->name('profile.info');
    Route::patch('/profile/domicile', [ProfileController::class, 'updateDomicile'])->name('profile.domicile');
    Route::patch('/profile/physical', [ProfileController::class, 'updatePhysical'])->name('profile.physical');
    Route::patch('/profile/location', [ProfileController::class, 'updateLocation'])->name('profile.location');

    Route::get('/profile/username/check', [ProfileUsernameController::class, 'check'])->name('profile.username.check');
    Route::patch('/profile/username', [ProfileUsernameController::class, 'update'])->name('profile.username.update');

    Route::patch('/profile/password', [ProfilePasswordController::class, 'update'])->name('profile.password');
    Route::patch('/profile/set-password', [ProfilePasswordController::class, 'set'])->name('profile.set-password');

    Route::post('/profile/photo', [ProfilePhotoController::class, 'upload'])->name('profile.photo.upload');
    Route::delete('/profile/photo', [ProfilePhotoController::class, 'delete'])->name('profile.photo.delete');

    Route::get('/profile/proofs', [AdditionalProofController::class, 'index'])->name('profile.proofs.index');
    Route::post('/profile/proofs', [AdditionalProofController::class, 'upload'])->name('profile.proofs.upload');
    Route::delete('/profile/proofs/{proofId}', [AdditionalProofController::class, 'destroy'])
        ->whereNumber('proofId')
        ->name('profile.proofs.destroy');

    Route::get('/regions/{level}', [ProfileController::class, 'regions'])
        ->where('level', 'provinces')
        ->name('regions.provinces');
    Route::get('/regions/{level}/{code}', [ProfileController::class, 'regions'])
        ->where('level', 'regencies|districts|villages')
        ->where('code', '[0-9.]+')
        ->name('regions.level');
});

/*
|--------------------------------------------------------------------------
| Penyajian foto profil & bukti via URL signed
|--------------------------------------------------------------------------
*/
Route::get('/profile/photos/{userId}', [ProfilePhotoController::class, 'serve'])
    ->middleware('signed')
    ->whereNumber('userId')
    ->name('profile.photo');

Route::get('/profile/proofs/{proofId}/file', [AdditionalProofController::class, 'serve'])
    ->middleware('signed')
    ->whereNumber('proofId')
    ->name('profile.proof.serve');

/*
|--------------------------------------------------------------------------
| Broadcasting (Pusher)
|--------------------------------------------------------------------------
*/
Route::post('/broadcasting/auth', [BroadcastController::class, 'authenticate'])
    ->middleware('auth:sanctum')
    ->name('broadcasting.auth');

/*
|--------------------------------------------------------------------------
| Register Mitra (wizard) - publik
|--------------------------------------------------------------------------
*/
Route::post('/partner/register', [AuthPartnerController::class, 'register'])->name('partner.register');
Route::get('/nik/check', [NikController::class, 'check'])->name('nik.check');
Route::get('/regions/provinces', [RegionController::class, 'provinces'])->name('regions.provinces.legacy');
Route::get('/regions/regencies/{code}', [RegionController::class, 'regencies'])->where('code', '[0-9.]+')->name('regions.regencies');
Route::get('/regions/districts/{code}', [RegionController::class, 'districts'])->where('code', '[0-9.]+')->name('regions.districts');
Route::get('/regions/villages/{code}', [RegionController::class, 'villages'])->where('code', '[0-9.]+')->name('regions.villages');
Route::get('/partner/service-types', [RegistrationController::class, 'serviceTypes'])->name('partner.registration.serviceTypes');

// Penyajian berkas pendaftaran privat: URL signed sementara (uid terikat di tanda tangan)
Route::get('/partner/registration/files/{fileId}', [RegistrationController::class, 'serveFile'])
    ->middleware('signed')
    ->whereNumber('fileId')
    ->name('partner.registration.file');

/*
|--------------------------------------------------------------------------
| Register Mitra (wizard) - terautentikasi
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:sanctum', 'role:partner'])->prefix('partner')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('partner.dashboard');
    Route::patch('/services/{serviceId}/toggle', [DashboardController::class, 'toggleService'])
        ->whereNumber('serviceId')
        ->name('partner.services.toggle');

    // CRUD Layanan Mitra
    Route::get('/my-services', [PartnerServiceController::class, 'index'])->name('partner.my-services.index');
    Route::get('/my-services/types', [PartnerServiceController::class, 'types'])->name('partner.my-services.types');
    Route::post('/my-services', [PartnerServiceController::class, 'store'])->name('partner.my-services.store');
    Route::get('/my-services/{id}', [PartnerServiceController::class, 'show'])->whereNumber('id')->name('partner.my-services.show');
    Route::patch('/my-services/{id}', [PartnerServiceController::class, 'update'])->whereNumber('id')->name('partner.my-services.update');
    Route::delete('/my-services/{id}', [PartnerServiceController::class, 'destroy'])->whereNumber('id')->name('partner.my-services.destroy');
    Route::post('/my-services/{id}/photos', [PartnerServiceController::class, 'uploadPhoto'])->whereNumber('id')->name('partner.my-services.upload-photo');
    Route::delete('/my-services/{id}/photos', [PartnerServiceController::class, 'deletePhoto'])->whereNumber('id')->name('partner.my-services.delete-photo');

    // Pengajuan ubah alamat domisili Mitra (persetujuan Admin — Butir 8)
    Route::get('/address-changes', [PartnerAddressChangeController::class, 'index'])->name('partner.address-changes.index');
    Route::post('/address-changes', [PartnerAddressChangeController::class, 'store'])->name('partner.address-changes.store');
    Route::post('/address-changes/{id}/cancel', [PartnerAddressChangeController::class, 'cancel'])
        ->whereNumber('id')
        ->name('partner.address-changes.cancel');

    Route::get('/registration', [RegistrationController::class, 'show'])->name('partner.registration.show');
    Route::post('/registration/step1', [RegistrationController::class, 'saveStep1'])->name('partner.registration.step1');
    Route::post('/registration/step3', [RegistrationController::class, 'saveStep3'])->name('partner.registration.step3');
    Route::post('/registration/step4', [RegistrationController::class, 'saveStep4'])->name('partner.registration.step4');
    Route::post('/registration/step5', [RegistrationController::class, 'saveStep5'])->name('partner.registration.step5');
    Route::post('/registration/files', [RegistrationController::class, 'uploadFile'])->name('partner.registration.upload');
    Route::delete('/registration/files/{fileId}', [RegistrationController::class, 'deleteFile'])
        ->whereNumber('fileId')
        ->name('partner.registration.deleteFile');
    Route::post('/registration/submit', [RegistrationController::class, 'submit'])->name('partner.registration.submit');
    Route::get('/registration/questions', [RegistrationController::class, 'physicalQuestions'])->name('partner.registration.questions');
});

/*
|--------------------------------------------------------------------------
| Chat realtime (Customer <-> Mitra)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->prefix('chat')->group(function () {
    Route::get('/conversations', [ChatController::class, 'index'])->name('chat.index');
    Route::post('/conversations', [ChatController::class, 'start'])->name('chat.start');
    Route::get('/conversations/{uuid}', [ChatController::class, 'show'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.show');
    Route::get('/conversations/{uuid}/messages', [ChatController::class, 'messages'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.messages');
    Route::post('/conversations/{uuid}/messages', [ChatController::class, 'sendText'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.sendText');
    Route::post('/conversations/{uuid}/images', [ChatController::class, 'sendImage'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.sendImage');
    Route::post('/conversations/{uuid}/read', [ChatController::class, 'markRead'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.markRead');
    Route::get('/unread-count', [ChatController::class, 'unreadCount'])->name('chat.unreadCount');
});

Route::get('/chat/messages/{message}/image', [ChatController::class, 'image'])
    ->middleware('signed')
    ->whereNumber('message')
    ->name('chat.image');

/*
|--------------------------------------------------------------------------
| Katalog layanan
|--------------------------------------------------------------------------
*/
Route::get('/home', [CatalogController::class, 'home'])->name('catalog.home');
Route::get('/catalog', [CatalogController::class, 'index'])->name('catalog.index');

Route::get('/services/{slug}', [ServiceDetailController::class, 'show'])
    ->where('slug', '[a-z0-9-]+')
    ->name('services.show');

Route::get('/services/{slug}/reviews', [ServiceDetailController::class, 'reviews'])
    ->where('slug', '[a-z0-9-]+')
    ->name('services.reviews');

/*
|--------------------------------------------------------------------------
| Syarat & Ketentuan (publik)
|--------------------------------------------------------------------------
*/
Route::get('/terms', [TermsController::class, 'show'])->name('terms.show');

/*
|--------------------------------------------------------------------------
| Order (Customer)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/orders/quote', [OrderController::class, 'quote'])->name('orders.quote');
    Route::post('/orders', [OrderController::class, 'store'])->name('orders.store');
    Route::get('/orders', [OrderController::class, 'index'])->name('orders.index');
    Route::get('/orders/{code}', [OrderController::class, 'show'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.show');
    Route::post('/orders/{code}/cancel', [OrderController::class, 'cancel'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.cancel');
    Route::post('/orders/{code}/customer-at-location', [OrderController::class, 'customerAtLocation'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.customerAtLocation');
    Route::post('/orders/{code}/duration-change/respond', [OrderController::class, 'respondToDurationChange'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.duration-change.respond');
    Route::post('/orders/{code}/verify-payment', [OrderController::class, 'verifyPayment'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.verifyPayment');
    Route::post('/orders/{code}/continue-payment', [OrderController::class, 'continuePayment'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.continue-payment');
    Route::post('/orders/{code}/switch-to-dp', [OrderController::class, 'switchToDp'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.switch-to-dp');

    // Foto bukti Customer
    Route::post('/orders/{code}/proofs/customer', [OrderProofController::class, 'uploadCustomerProof'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.proofs.customer');

    // Ulasan Customer setelah order selesai
    Route::get('/orders/{code}/review', [ReviewController::class, 'show'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.review.show');
    Route::post('/orders/{code}/review', [ReviewController::class, 'store'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('orders.review.store');

    // Edit & hapus ulasan (by review ID)
    Route::patch('/reviews/{id}', [ReviewController::class, 'update'])
        ->whereNumber('id')
        ->name('reviews.update');
    Route::delete('/reviews/{id}', [ReviewController::class, 'destroy'])
        ->whereNumber('id')
        ->name('reviews.destroy');

    // Tab ulasan Customer
    Route::get('/customer/reviews', [CustomerReviewController::class, 'index'])
        ->name('customer.reviews.index');
    Route::get('/customer/reviews/pending', [CustomerReviewController::class, 'pending'])
        ->name('customer.reviews.pending');
});

/*
|--------------------------------------------------------------------------
| Order (Mitra)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:sanctum', 'role:partner'])->prefix('partner')->group(function () {
    Route::get('/orders', [PartnerOrderController::class, 'index'])->name('partner.orders.index');
    Route::get('/orders/{code}', [PartnerOrderController::class, 'show'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.show');
    Route::post('/orders/{code}/accept', [PartnerOrderController::class, 'accept'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.accept');
    Route::post('/orders/{code}/reject', [PartnerOrderController::class, 'reject'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.reject');
    Route::post('/orders/{code}/start-work', [PartnerOrderController::class, 'startWork'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.start-work');
    Route::post('/orders/{code}/duration-change', [PartnerOrderController::class, 'requestDurationChange'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.duration-change');
    Route::post('/orders/{code}/confirm-complete', [PartnerOrderController::class, 'confirmComplete'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.confirm-complete');
    Route::post('/orders/{code}/cancel', [PartnerOrderController::class, 'cancelByPartner'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.cancel');
    Route::post('/orders/{code}/open-chat', [PartnerOrderController::class, 'openChat'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.open-chat');
    Route::post('/orders/{code}/arrive', [PartnerOrderController::class, 'arrive'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.arrive');
    Route::post('/orders/{code}/claim-absent', [PartnerOrderController::class, 'claimAbsent'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.claimAbsent');

    // Foto konfirmasi selesai Mitra
    Route::post('/orders/{code}/proofs/partner', [OrderProofController::class, 'uploadPartnerProof'])
        ->where('code', 'QIW-[0-9A-Z-]+')
        ->name('partner.orders.proofs');

    // Saldo dan ledger Mitra
    Route::get('/ledger/summary', [PartnerLedgerController::class, 'summary'])->name('partner.ledger.summary');
    Route::get('/ledger/transactions', [PartnerLedgerController::class, 'transactions'])->name('partner.ledger.transactions');
    Route::get('/ledger/in', [PartnerLedgerController::class, 'transactionsIn'])->name('partner.ledger.in');
    Route::get('/ledger/out', [PartnerLedgerController::class, 'transactionsOut'])->name('partner.ledger.out');
    Route::get('/ledger/transactions/{id}', [PartnerLedgerController::class, 'show'])->whereNumber('id')->name('partner.ledger.show');

    // Rekening bank / e-wallet
    Route::get('/bank-accounts', [BankAccountController::class, 'index'])->name('partner.bank-accounts.index');
    Route::post('/bank-accounts', [BankAccountController::class, 'store'])->name('partner.bank-accounts.store');
    Route::patch('/bank-accounts/{id}/default', [BankAccountController::class, 'setDefault'])->whereNumber('id')->name('partner.bank-accounts.default');
    Route::delete('/bank-accounts/{id}', [BankAccountController::class, 'destroy'])->whereNumber('id')->name('partner.bank-accounts.destroy');

    // Penarikan saldo
    Route::get('/withdrawals', [WithdrawalController::class, 'index'])->name('partner.withdrawals.index');
    Route::post('/withdrawals', [WithdrawalController::class, 'store'])->name('partner.withdrawals.store');
    Route::get('/withdrawals/summary', [WithdrawalController::class, 'summary'])->name('partner.withdrawals.summary');

    // Tab ulasan Mitra
    Route::get('/reviews', [PartnerReviewController::class, 'index'])->name('partner.reviews.index');
    Route::get('/reviews/summary', [PartnerReviewController::class, 'summary'])->name('partner.reviews.summary');

    // Balasan Mitra
    Route::post('/reviews/{reviewId}/reply', [ReviewReplyController::class, 'store'])
        ->whereNumber('reviewId')
        ->name('partner.reviews.reply.store');
    Route::patch('/review-replies/{id}', [ReviewReplyController::class, 'update'])
        ->whereNumber('id')
        ->name('partner.reviews.reply.update');
    Route::delete('/review-replies/{id}', [ReviewReplyController::class, 'destroy'])
        ->whereNumber('id')
        ->name('partner.reviews.reply.destroy');
});

/*
|--------------------------------------------------------------------------
| Penyajian foto bukti order via URL signed
|--------------------------------------------------------------------------
*/
Route::get('/orders/proofs/{proof}', [OrderProofController::class, 'serve'])
    ->middleware(['signed', 'auth:sanctum'])
    ->whereNumber('proof')
    ->name('orders.proofs.serve');

/*
|--------------------------------------------------------------------------
| Webhook Xendit (tidak memakai auth:sanctum)
|--------------------------------------------------------------------------
*/
Route::prefix('xendit')->group(function () {
    Route::post('/webhook/invoice', [XenditWebhookController::class, 'invoice'])->name('xendit.webhook.invoice');
    Route::post('/webhook/refund', [XenditWebhookController::class, 'refund'])->name('xendit.webhook.refund');
    Route::post('/webhook/disbursement', [WithdrawalController::class, 'webhook'])->name('xendit.webhook.disbursement');
});

/*
|--------------------------------------------------------------------------
| Notifikasi dalam aplikasi
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->prefix('notifications')->group(function () {
    Route::get('/', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.readAll');
    Route::post('/{id}/read', [NotificationController::class, 'markRead'])
        ->whereNumber('id')
        ->name('notifications.read');
});

/*
|--------------------------------------------------------------------------
| Panel Admin (khusus role admin + Gate izin)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:sanctum', 'role:admin'])->prefix('admin')->group(function () {
    Route::get('/dashboard', [AdminDashboardController::class, 'index'])->name('admin.dashboard');

    Route::get('/registrations', [AdminRegistrationController::class, 'index'])->name('admin.registrations.index');
    Route::get('/registrations/{id}', [AdminRegistrationController::class, 'show'])
        ->whereNumber('id')
        ->name('admin.registrations.show');
    Route::get('/registrations/{id}/files/{fileId}', [AdminRegistrationController::class, 'serveFile'])
        ->whereNumber(['id', 'fileId'])
        ->name('admin.registrations.file');
    Route::post('/registrations/{id}/approve', [AdminRegistrationController::class, 'approve'])
        ->whereNumber('id')
        ->name('admin.registrations.approve');
    Route::post('/registrations/{id}/reject', [AdminRegistrationController::class, 'reject'])
        ->whereNumber('id')
        ->name('admin.registrations.reject');

    // Bukti tambahan Mitra
    Route::get('/proofs', [AdminAdditionalProofController::class, 'index'])->name('admin.proofs.index');
    Route::get('/proofs/{id}', [AdminAdditionalProofController::class, 'show'])->whereNumber('id')->name('admin.proofs.show');
    Route::get('/proofs/{id}/file', [AdminAdditionalProofController::class, 'serveFile'])->whereNumber('id')->name('admin.proofs.file');
    Route::post('/proofs/{id}/approve', [AdminAdditionalProofController::class, 'approve'])->whereNumber('id')->name('admin.proofs.approve');
    Route::post('/proofs/{id}/reject', [AdminAdditionalProofController::class, 'reject'])->whereNumber('id')->name('admin.proofs.reject');

    // Pengajuan ubah alamat domisili Mitra (Butir 8)
    Route::get('/address-changes', [AdminAddressChangeController::class, 'index'])->name('admin.address-changes.index');
    Route::get('/address-changes/{id}', [AdminAddressChangeController::class, 'show'])->whereNumber('id')->name('admin.address-changes.show');
    Route::post('/address-changes/{id}/approve', [AdminAddressChangeController::class, 'approve'])->whereNumber('id')->name('admin.address-changes.approve');
    Route::post('/address-changes/{id}/reject', [AdminAddressChangeController::class, 'reject'])->whereNumber('id')->name('admin.address-changes.reject');

    // Kelola pengguna
    Route::get('/users', [AdminUserController::class, 'index'])->name('admin.users.index');
    Route::get('/users/{id}', [AdminUserController::class, 'show'])->whereNumber('id')->name('admin.users.show');
    Route::post('/users/{id}/suspend', [AdminUserController::class, 'suspend'])->whereNumber('id')->name('admin.users.suspend');
    Route::post('/users/{id}/unsuspend', [AdminUserController::class, 'unsuspend'])->whereNumber('id')->name('admin.users.unsuspend');

    // Pemantauan order (hanya-baca)
    Route::get('/orders', [AdminOrderController::class, 'index'])->name('admin.orders.index');
    Route::get('/orders/{id}', [AdminOrderController::class, 'show'])->whereNumber('id')->name('admin.orders.show');
    Route::get('/orders/{id}/proofs/{proofId}', [AdminOrderController::class, 'serveProof'])
        ->whereNumber(['id', 'proofId'])
        ->name('admin.orders.proof');

    // Refund manual
    Route::get('/refunds', [AdminRefundController::class, 'index'])->name('admin.refunds.index');
    Route::get('/refunds/{id}', [AdminRefundController::class, 'show'])->whereNumber('id')->name('admin.refunds.show');
    Route::post('/refunds/{id}/mark-done', [AdminRefundController::class, 'markDone'])->whereNumber('id')->name('admin.refunds.markDone');
    Route::post('/refunds/{id}/reject', [AdminRefundController::class, 'reject'])->whereNumber('id')->name('admin.refunds.reject');

    // Pengaturan sistem
    Route::get('/settings', [AdminSettingController::class, 'index'])->name('admin.settings.index');
    Route::patch('/settings/{key}', [AdminSettingController::class, 'update'])->name('admin.settings.update');

    // Jejak audit (hanya-baca)
    Route::get('/audit-logs', [AdminAuditController::class, 'index'])->name('admin.audit.index');
    Route::get('/audit-logs/{id}', [AdminAuditController::class, 'show'])->whereNumber('id')->name('admin.audit.show');

    // Tinjau dan pantau penarikan saldo
    Route::get('/withdrawals', [AdminWithdrawalController::class, 'index'])->name('admin.withdrawals.index');
    Route::post('/withdrawals/{id}/approve', [AdminWithdrawalController::class, 'approve'])->whereNumber('id')->name('admin.withdrawals.approve');
    Route::post('/withdrawals/{id}/complete', [AdminWithdrawalController::class, 'complete'])->whereNumber('id')->name('admin.withdrawals.complete');
    Route::post('/withdrawals/{id}/reject', [AdminWithdrawalController::class, 'reject'])->whereNumber('id')->name('admin.withdrawals.reject');
});
