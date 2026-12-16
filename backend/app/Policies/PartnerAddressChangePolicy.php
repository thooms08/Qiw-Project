<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\PartnerAddressChangeRequest;
use App\Models\User;
use App\Support\AdminPermissions;

/**
 * Policy otorisasi pengajuan ubah alamat domisili Mitra (Butir 8).
 */
class PartnerAddressChangePolicy
{
    public function viewAny(User $user): bool
    {
        return AdminPermissions::allows($user, 'admin.address_changes.view');
    }

    public function view(User $user, PartnerAddressChangeRequest $changeRequest): bool
    {
        if (AdminPermissions::allows($user, 'admin.address_changes.view')) {
            return true;
        }

        return $user->role === Role::Partner && $changeRequest->user_id === $user->id;
    }

    public function create(User $user): bool
    {
        if ($user->role !== Role::Partner) {
            return false;
        }

        $profile = $user->partnerProfile;

        return $profile !== null && in_array($profile->verification_status, ['verified', 'approved'], true);
    }

    public function cancel(User $user, PartnerAddressChangeRequest $changeRequest): bool
    {
        return $user->role === Role::Partner
            && $changeRequest->user_id === $user->id
            && $changeRequest->isPending();
    }

    public function review(User $user, PartnerAddressChangeRequest $changeRequest): bool
    {
        return AdminPermissions::allows($user, 'admin.address_changes.review');
    }
}
