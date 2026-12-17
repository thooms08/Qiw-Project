<?php

namespace App\Support;

use App\Enums\Role;
use App\Models\User;

/**
 * Definisi izin granular Admin.
 * Saat ini satu peran Admin memiliki seluruh izin, namun struktur Gate
 * disiapkan agar mudah dipecah (mis. verifikator, keuangan) di tahap berikutnya.
 */
class AdminPermissions
{
    public const ALL = [
        'admin.access',
        'admin.registrations.view',
        'admin.registrations.review',
        'admin.proofs.view',
        'admin.proofs.review',
        'admin.address_changes.view',
        'admin.address_changes.review',
        'admin.users.view',
        'admin.users.manage',
        'admin.orders.view',
        'admin.refunds.manage',
        'admin.settings.manage',
        'admin.audit.view',
        'admin.withdrawals.view',
        'admin.withdrawals.manage',
    ];

    public static function allows(User $user, string $ability): bool
    {
        if ($user->role !== Role::Admin) {
            return false;
        }

        return in_array($ability, self::ALL, true);
    }
}
